"""
src/transformer.py — Synthetic Data Transformer.
Replaces detected PII entities with realistic synthetic equivalents.
Uses Presidio Anonymizer + custom synthetic replacements.
"""
import random
import string
from presidio_anonymizer import AnonymizerEngine
from presidio_anonymizer.entities import RecognizerResult, OperatorConfig


SYNTHETIC_NAMES = [
    "Alex Mercer", "Jordan Hayes", "Taylor Quinn", "Casey Morgan",
    "Riley Chen", "Avery Blake", "Morgan Ellis", "Skyler Reed"
]
SYNTHETIC_DOMAINS = ["synthcorp.io", "privacytest.net", "redacted-org.com"]


def _random_ssn():
    return f"000-{random.randint(10,99)}-{random.randint(1000,9999)}"

def _random_email():
    user = ''.join(random.choices(string.ascii_lowercase, k=6))
    return f"{user}@{random.choice(SYNTHETIC_DOMAINS)}"

def _random_phone():
    return f"(555) {random.randint(100,999)}-{random.randint(1000,9999)}"

def _random_date():
    return f"19{random.randint(50,99)}-{random.randint(1,12):02d}-{random.randint(1,28):02d}"


OPERATOR_MAP = {
    "PERSON":         lambda _: random.choice(SYNTHETIC_NAMES),
    "EMAIL_ADDRESS":  lambda _: _random_email(),
    "PHONE_NUMBER":   lambda _: _random_phone(),
    "US_SSN":         lambda _: _random_ssn(),
    "DATE_TIME":      lambda _: _random_date(),
    "LOCATION":       lambda _: "REDACTED_LOCATION",
    "ORGANIZATION":   lambda _: "SYNTHETIC_ORG",
    "CREDIT_CARD":    lambda _: "4000-0000-0000-0000",
    "IP_ADDRESS":     lambda _: "10.0.0.0",
}


class SyntheticTransformer:
    def __init__(self):
        print("[Transformer] Initializing Presidio AnonymizerEngine...")
        self.engine = AnonymizerEngine()

    def transform(self, text: str, audit_results: list) -> str:
        """
        Replaces all detected PII with synthetic equivalents.
        Falls back to <ENTITY_TYPE> tag if no custom replacer defined.
        """
        if not audit_results:
            return text

        recognizer_results = [
            RecognizerResult(
                entity_type=e["entity_type"],
                start=e["start"],
                end=e["end"],
                score=e["score"]
            )
            for e in audit_results
        ]

        operators = {}
        for e in audit_results:
            etype = e["entity_type"]
            if etype not in operators:
                if etype in OPERATOR_MAP:
                    fn = OPERATOR_MAP[etype]
                    operators[etype] = OperatorConfig("custom", {"lambda": fn})
                else:
                    operators[etype] = OperatorConfig("replace", {"new_value": f"<{etype}>"})

        result = self.engine.anonymize(
            text=text,
            analyzer_results=recognizer_results,
            operators=operators
        )
        return result.text