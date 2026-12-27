FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
RUN cd /usr/share/nginx/html && sh publicar.sh && rm publicar.sh nginx.conf
EXPOSE 80
