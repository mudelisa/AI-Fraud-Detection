import pandas as pd
import json

df = pd.read_csv("dataset/creditcard.csv")

feature_cols = [
    "Time",
    "V1", "V2", "V3", "V4", "V5", "V6", "V7",
    "V8", "V9", "V10", "V11", "V12", "V13", "V14",
    "V15", "V16", "V17", "V18", "V19", "V20", "V21",
    "V22", "V23", "V24", "V25", "V26", "V27", "V28",
    "Amount"
]

fraud_samples = df[df["Class"] == 1].head(10)
safe_samples = df[df["Class"] == 0].head(10)

def to_payload(row):
    return {
        "features": [float(row[col]) for col in feature_cols]
    }

output = {
    "fraud": [to_payload(row) for _, row in fraud_samples.iterrows()],
    "safe": [to_payload(row) for _, row in safe_samples.iterrows()]
}

with open("ml/postman_samples.json", "w", encoding="utf-8") as f:
    json.dump(output, f, indent=2)

print(" Gerçek dataset satırları ml/postman_samples.json dosyasına yazıldı.")