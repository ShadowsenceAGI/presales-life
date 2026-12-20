FROM nginx:alpine

# Remove default nginx welcome files
RUN rm -rf /usr/share/nginx/html/*

# Copy static presales workbench runtime & assets
COPY index.html life.html motion-preview.html hero-lab.html cast-b-lab.html character-lab.html npc-lab.html /usr/share/nginx/html/
COPY 步态校准.html /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY source /usr/share/nginx/html/source

# Minimal nginx config with clean caching and mime types
RUN printf 'server {\n\
  listen 80;\n\
  server_name _;\n\
  root /usr/share/nginx/html;\n\
  index index.html;\n\
  gzip on;\n\
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;\n\
  location / {\n\
    try_files $uri $uri/ /index.html;\n\
  }\n\
}\n' > /etc/nginx/conf.d/default.conf

LABEL org.opencontainers.image.source="https://github.com/ShadowsenceAGI/presales-life"
LABEL org.opencontainers.image.description="售前人生 · 星讯未来街 — Interactive 2.5D AI Presales Workbench"
LABEL org.opencontainers.image.licenses="MIT"

EXPOSE 80
