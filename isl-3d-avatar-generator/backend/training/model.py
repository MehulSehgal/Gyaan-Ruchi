from __future__ import annotations

import torch
from torch import nn
from torch.nn import functional as F


class GlossToMotionTransformer(nn.Module):
    """Research scaffold; useful predictions require licensed, reviewed training pairs."""

    def __init__(
        self,
        vocabulary_size: int,
        joint_count: int,
        model_width: int = 192,
        attention_heads: int = 6,
        encoder_layers: int = 4,
        decoder_layers: int = 4,
        max_gloss_tokens: int = 128,
        max_frames: int = 1800,
    ) -> None:
        super().__init__()
        if model_width % attention_heads:
            raise ValueError("model_width must be divisible by attention_heads.")
        self.max_gloss_tokens = max_gloss_tokens
        self.max_frames = max_frames
        self.token_embedding = nn.Embedding(vocabulary_size, model_width, padding_idx=0)
        self.gloss_positions = nn.Embedding(max_gloss_tokens, model_width)
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=model_width,
            nhead=attention_heads,
            batch_first=True,
            norm_first=True,
        )
        self.encoder = nn.TransformerEncoder(encoder_layer, num_layers=encoder_layers)
        decoder_layer = nn.TransformerDecoderLayer(
            d_model=model_width,
            nhead=attention_heads,
            batch_first=True,
            norm_first=True,
        )
        self.decoder = nn.TransformerDecoder(decoder_layer, num_layers=decoder_layers)
        self.frame_queries = nn.Embedding(max_frames, model_width)
        self.rotation_head = nn.Linear(model_width, joint_count * 4)
        self.joint_count = joint_count

    def forward(self, gloss_ids: torch.Tensor, output_frames: int) -> torch.Tensor:
        if output_frames < 1 or output_frames > self.max_frames:
            raise ValueError(f"output_frames must be between 1 and {self.max_frames}.")
        batch_size, token_count = gloss_ids.shape
        if token_count > self.max_gloss_tokens:
            raise ValueError(f"Gloss sequence exceeds {self.max_gloss_tokens} tokens.")
        padding_mask = gloss_ids.eq(0)
        positions = torch.arange(token_count, device=gloss_ids.device).unsqueeze(0)
        source = self.token_embedding(gloss_ids) + self.gloss_positions(positions)
        memory = self.encoder(source, src_key_padding_mask=padding_mask)
        frame_indices = torch.arange(output_frames, device=gloss_ids.device)
        queries = self.frame_queries(frame_indices).unsqueeze(0).expand(batch_size, -1, -1)
        decoded = self.decoder(queries, memory, memory_key_padding_mask=padding_mask)
        rotations = self.rotation_head(decoded).view(
            batch_size, output_frames, self.joint_count, 4
        )
        return F.normalize(rotations, p=2, dim=-1, eps=1e-8)


def quaternion_loss(
    prediction: torch.Tensor,
    target: torch.Tensor,
    frame_mask: torch.Tensor,
) -> torch.Tensor:
    dot = (prediction * target).sum(dim=-1).abs().clamp(max=1.0)
    mask = frame_mask.unsqueeze(-1).expand_as(dot)
    loss = (1.0 - dot) * mask
    return loss.sum() / mask.sum().clamp_min(1)
