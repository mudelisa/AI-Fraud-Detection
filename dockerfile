FROM python:3.10-slim

WORKDIR /app

# Bağımlılıkları kopyala ve kur
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Tüm ana dizindeki kodları (app/, instance/, ml/, run.py vb.) içeri aktar
COPY . .

EXPOSE 5000

CMD ["python", "run.py"]