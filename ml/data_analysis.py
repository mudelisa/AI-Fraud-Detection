import pandas as pd

df = pd.read_csv("dataset/creditcard.csv")

print("First 5 rows:")
print(df.head())

print("\nDataset Shape:")
print(df.shape)

print("\nFraud Distribution:")
print(df["Class"].value_counts())

print("\nFraud Ratio:")
print(df["Class"].value_counts(normalize=True) * 100)

print("\nMissing Values:")
print(df.isnull().sum())