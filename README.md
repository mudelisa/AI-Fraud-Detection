# AI Fraud Detection

Kredi kartı işlemlerini makine öğrenmesiyle puanlayan, riskli olanları engelleyen veya incelemeye ayıran web uygulaması.

![Dashboard](docs/dashboard.png)

## Özellikler

- **Risk puanı:** Her işlem 0-100 arası puan alır ve LOW, MEDIUM veya HIGH olarak sınıflandırılır.
- **Otomatik karar:** Düşük riskli işlem onaylanır, orta riskli işlem incelemeye alınır, yüksek riskli işlem engellenir.
- **Elle inceleme:** Yetkili kullanıcı bekleyen işlemi onaylar veya engeller.
- **Canlı akış:** Yeni işlemler WebSocket ile panele anında düşer.
- **Denetim kayıtları:** Girişler, kararlar ve elle yapılan işlemler kaydedilir.
- **Model seçimi:** Ayarlar ekranından Random Forest veya XGBoost seçilir, yeni tahminler seçilen modelle yapılır.
- **JWT ile giriş**

## Ekran görüntüleri

| Giriş | İşlemler |
|---|---|
| ![Giriş](docs/giris.png) | ![İşlemler](docs/islemler.png) |

| Tehdit izleme | Grafikler |
|---|---|
| ![Tehdit izleme](docs/tehdit-izleme.png) | ![Grafikler](docs/grafikler.png) |

| İşlem detayı | Denetim kayıtları |
|---|---|
| ![İşlem detayı](docs/islem-detayi.png) | ![Denetim kayıtları](docs/denetim-kayitlari.png) |

| Ayarlar |
|---|
| ![Ayarlar](docs/ayarlar.png) |

## Modeller

Veri dengesizliği SMOTETomek ile azaltıldı. Sonuçlar, verinin ayrılan %20'lik test kısmına aittir.

| Model | Precision | Recall | F1 | Yanlış alarm |
|---|---|---|---|---|
| Random Forest + SMOTETomek | %83 | %86 | 0,84 | 17 |
| XGBoost | %69 | %87 | 0,77 | 38 |

Random Forest, benzer yakalama oranında daha az yanlış alarm verdiği için varsayılan modeldir.

## Kullanılan teknolojiler

- **Backend:** Python, Flask, Flask-SocketIO, SQLAlchemy, PostgreSQL
- **Makine öğrenmesi:** scikit-learn, XGBoost, imbalanced-learn
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Framer Motion
- **Kurulum:** Docker Compose

## Çalıştırma

Docker gereklidir.

1. `env.example` dosyasını `.env` adıyla kopyalayıp değerleri değiştirin.
2. Uygulamayı başlatın:

   ```bash
   docker compose up --build
   ```

3. Ayrı bir terminalde giriş yapacak kullanıcıyı oluşturun:

   ```bash
   docker compose exec backend python create_db.py
   ```

4. http://localhost:5173 adresini açın.

Örnek işlem göndermek için `ml/postman_samples.json` dosyasındaki veriler kullanılabilir.

## Modeli yeniden eğitme

Eğitilmiş modeller `ml/` klasöründedir. Yeniden eğitmek için Kaggle'daki [Credit Card Fraud Detection](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) veri setini indirip `dataset/creditcard.csv` olarak kaydedin ve çalıştırın:

```bash
python ml/train_model.py
```

Veri seti boyutu nedeniyle depoda yer almaz.

## Bilinen eksikler

- `/predict` adresi giriş istemiyor. Uygulama yerel kullanım içindir.
