# Sert le jeu avec nginx. Inutile pour GitHub Pages, qui n'exécute pas de conteneur.
#   docker build -t osselet .
#   docker run --rm -p 8080:80 osselet   → http://localhost:8080
FROM nginx:alpine
COPY index.html /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY art /usr/share/nginx/html/art
COPY fonts /usr/share/nginx/html/fonts
