"""
src/unlearning_controller.py — Surgical Unlearning via SISA.
Identifies and retrains only the shard containing the target record.
"""
from src.llm_trainer import SISATrainer


class UnlearningController:
    def __init__(self, num_shards: int, all_texts: list, all_ids: list):
        self.num_shards = num_shards
        self.all_texts = all_texts
        self.all_ids = all_ids
        # Build shard mapping: index i -> shard (i % num_shards)
        self.shards = {i: [] for i in range(num_shards)}
        self.shard_ids = {i: [] for i in range(num_shards)}
        for idx, (text, rid) in enumerate(zip(all_texts, all_ids)):
            shard_idx = idx % num_shards
            self.shards[shard_idx].append(text)
            self.shard_ids[shard_idx].append(rid)

    def _find_shard(self, record_id: str):
        for shard_idx, ids in self.shard_ids.items():
            if record_id in ids:
                return shard_idx
        return None

    def unlearn(self, record_id: str):
        shard_idx = self._find_shard(record_id)
        if shard_idx is None:
            print(f"[Unlearn] Record '{record_id}' not found in any shard.")
            return

        print(f"[Unlearn] Found record in Shard {shard_idx+1}. Removing and retraining...")

        # Remove target record from shard
        rid_pos = self.shard_ids[shard_idx].index(record_id)
        updated_texts = [t for i, t in enumerate(self.shards[shard_idx]) if i != rid_pos]

        if not updated_texts:
            print(f"[Unlearn] Shard {shard_idx+1} is now empty after removal. Skipping retrain.")
            return

        # Retrain only this shard
        trainer = SISATrainer(num_shards=self.num_shards, epochs=1)
        retrained_sd = trainer.train_shard(shard_idx, updated_texts)

        # Load other shards' state dicts for re-aggregation
        import os, torch
        from transformers import AutoModelForCausalLM
        from src.llm_trainer import SHARD_DIR

        state_dicts = []
        for i in range(self.num_shards):
            shard_path = os.path.join(SHARD_DIR, f"shard_{i}")
            if i == shard_idx:
                state_dicts.append(retrained_sd)
            elif os.path.isdir(shard_path):
                m = AutoModelForCausalLM.from_pretrained(shard_path)
                state_dicts.append(m.state_dict())

        trainer.aggregate(state_dicts)
        print(f"[Unlearn] Surgical unlearning + re-aggregation complete.")