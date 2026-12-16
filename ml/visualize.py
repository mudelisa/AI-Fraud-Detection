import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("dataset/creditcard.csv")

fraud_counts = df["Class"].value_counts()

plt.figure(figsize=(6, 4))

fraud_counts.plot(kind="bar")

plt.title("Fraud vs Normal Transactions")

plt.xlabel("Class")

plt.ylabel("Count")

plt.xticks([0, 1], ["Normal", "Fraud"], rotation=0)

plt.show()

import matplotlib.pyplot as plt
import seaborn as sns

# Verilerimizi el ile tanımlıyoruz (Senin terminal çıktılarından aldık)
modeller = ['Eski Model\n(Dengesiz Veri)', 'Yeni Model\n(SMOTE ile Dengelenmiş)']
dolandirici_sayisi = [394, 227451]
recall_skorlari = [76.0, 85.0] # Yüzdesel yakalama oranları

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# 1. GRAFİK: Veri Dağılımı Nasıl Değişti?
sns.barplot(x=modeller, y=dolandirici_sayisi, ax=axes[0], palette='Oranges')
axes[0].set_title('Eğitim Verisindeki Dolandırıcı (Fraud) Sayısı', fontsize=12, fontweight='bold')
axes[0].set_ylabel('Veri Adeti')
for p in axes[0].patches:
    axes[0].annotate(f"{int(p.get_height()):,}", (p.get_x() + p.get_width() / 2., p.get_height()),
                ha='center', va='center', xytext=(0, 5), textcoords='offset points', fontweight='bold')

# 2. GRAFİK: Hırsız Yakalama Oranı (Recall) Nasıl Gelişti?
sns.barplot(x=modeller, y=recall_skorlari, ax=axes[1], palette='Purples')
axes[1].set_title('Yapay Zekanın Fraud Yakalama Oranı (Recall %)', fontsize=12, fontweight='bold')
axes[1].set_ylabel('Başarı Yüzdesi (%)')
axes[1].set_ylim(0, 100)
for p in axes[1].patches:
    axes[1].annotate(f"%{p.get_height()}", (p.get_x() + p.get_width() / 2., p.get_height()),
                ha='center', va='center', xytext=(0, 5), textcoords='offset points', fontweight='bold')

plt.tight_layout()
plt.show()


import matplotlib.pyplot as plt
import seaborn as sns

# İki modelin senin terminal çıktılarından aldığımız net verileri
modeller = ['Random Forest\n(SMOTE)', 'XGBoost\n(SMOTE)']

# 1. Metrik: Kaçan Hırsız Sayısı (False Negative) - Ne kadar düşükse o kadar iyi!
kacan_hirsizlar = [15, 13] 

# 2. Metrik: Hırsız Yakalama Oranı (Recall %) - Ne kadar yüksekse o kadar iyi!
recall_oranlari = [85.0, 87.0]

fig, axes = plt.subplots(1, 2, figsize=(14, 5))

# 1. GRAFİK: Gözden Kaçan Hırsızların Karşılaştırması
sns.barplot(x=modeller, y=kacan_hirsizlar, ax=axes[0], palette='Reds_r')
axes[0].set_title('Gözden Kaçan Dolandırıcı Sayısı (Düşük Olan İyi)', fontsize=12, fontweight='bold')
axes[0].set_ylabel('Kaçan Hırsız Sayısı')
for p in axes[0].patches:
    axes[0].annotate(f"{int(p.get_height())} Hırsız", (p.get_x() + p.get_width() / 2., p.get_height()),
                ha='center', va='center', xytext=(0, 5), textcoords='offset points', fontweight='bold')

# 2. GRAFİK: Yakalama Oranlarının (Recall) Karşılaştırması
sns.barplot(x=modeller, y=recall_oranlari, ax=axes[1], palette='Greens')
axes[1].set_title('Modelin Fraud Yakalama Gücü (Recall %)', fontsize=12, fontweight='bold')
axes[1].set_ylabel('Başarı Yüzdesi (%)')
axes[1].set_ylim(0, 100)
for p in axes[1].patches:
    axes[1].annotate(f"%{p.get_height()}", (p.get_x() + p.get_width() / 2., p.get_height()),
                ha='center', va='center', xytext=(0, 5), textcoords='offset points', fontweight='bold')

plt.tight_layout()
plt.show()


import matplotlib.pyplot as plt
import seaborn as sns

# Dört modelin performans verileri
modeller = ['RF (Saf)', 'RF (SMOTE)', 'XGBoost (SMOTE)', 'Final Boss\n(SMOTETomek)']
kacan_hirsizlar = [24, 15, 13, 14]
recall_oranlari = [76, 85, 87, 86]
yanlis_alarm = [1, 12, 38, 17]

fig, axes = plt.subplots(1, 3, figsize=(18, 5))

# Grafik 1: Kaçan Hırsızlar
sns.barplot(x=modeller, y=kacan_hirsizlar, ax=axes[0], palette='Reds_r')
axes[0].set_title('Gözden Kaçan Dolandırıcılar (Düşük İyi)')

# Grafik 2: Recall
sns.barplot(x=modeller, y=recall_oranlari, ax=axes[1], palette='Greens')
axes[1].set_title('Yakalama Başarısı - Recall (%)')

# Grafik 3: Yanlış Alarm
sns.barplot(x=modeller, y=yanlis_alarm, ax=axes[2], palette='Blues')
axes[2].set_title('Yanlış Alarm Sayısı (Düşük İyi)')

plt.tight_layout()
plt.show()