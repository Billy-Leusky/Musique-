# Serveur de reconnaissance de partitions (Audiveris) pour la Boîte à outils musique
FROM ubuntu:24.04
ARG AUDIVERIS=5.11.0
ENV DEBIAN_FRONTEND=noninteractive TESSDATA_PREFIX=/usr/share/tesseract-ocr/5/tessdata
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl python3 tesseract-ocr-eng tesseract-ocr-fra fontconfig fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
# Paquet officiel : https://github.com/Audiveris/audiveris/releases (Audiveris-5.11.0-ubuntu24.04-x86_64.deb)
COPY Audiveris.deb /tmp/a.deb
RUN apt-get update && apt-get install -y --no-install-recommends libasound2t64 libbsd0 libx11-6 libxext6 libxi6 libxrender1 libxtst6 zlib1g libgtk-3-0t64 \
 && dpkg-deb -x /tmp/a.deb / && sed -i "s/-Xmx8G/-Xmx2300m/" /opt/audiveris/lib/app/Audiveris.cfg && rm -rf /tmp/a.deb /var/lib/apt/lists/*
COPY serveur.py /app/serveur.py
EXPOSE 8080
CMD ["python3","/app/serveur.py"]
