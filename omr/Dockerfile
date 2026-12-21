# Serveur de reconnaissance de partitions (homr + Audiveris) pour la Boîte à outils musique
FROM ubuntu:24.04
ARG AUDIVERIS=5.11.0
ENV DEBIAN_FRONTEND=noninteractive TESSDATA_PREFIX=/opt/tessdata
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl python3 python3-venv poppler-utils imagemagick fontconfig fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
# Paquet officiel d'Audiveris (licence AGPL-3.0)
ADD https://github.com/Audiveris/audiveris/releases/download/${AUDIVERIS}/Audiveris-${AUDIVERIS}-ubuntu24.04-x86_64.deb /tmp/a.deb
RUN apt-get update && apt-get install -y --no-install-recommends libasound2t64 libbsd0 libx11-6 libxext6 libxi6 libxrender1 libxtst6 zlib1g libgtk-3-0t64 \
 && dpkg-deb -x /tmp/a.deb / && sed -i "s/-Xmx8G/-Xmx2300m/" /opt/audiveris/lib/app/Audiveris.cfg && rm -rf /tmp/a.deb /var/lib/apt/lists/*
# Données Tesseract complètes (moteur « legacy » utilisé par Audiveris pour lire les textes)
RUN mkdir -p /opt/tessdata && for l in eng fra deu ita; do curl -fsSL -o /opt/tessdata/$l.traineddata https://raw.githubusercontent.com/tesseract-ocr/tessdata/main/$l.traineddata; done
# homr (notes et rythmes, réseau de neurones ; modèles téléchargés à la construction)
RUN python3 -m venv /opt/homr && /opt/homr/bin/pip install --no-cache-dir homr==1.0.0 onnxruntime && /opt/homr/bin/homr --init && chmod -R a+rX /opt/homr
ENV OMR_HOMR=/opt/homr/bin/homr
RUN userdel -r ubuntu 2>/dev/null; useradd -m -u 1000 user
COPY serveur.py convertir.py fusion.py enrichir.py /app/
USER 1000
ENV HOME=/home/user PORT=7860
EXPOSE 7860
CMD ["python3","/app/serveur.py"]
