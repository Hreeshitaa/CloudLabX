FROM codercom/code-server:latest
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    openjdk-21-jdk gcc g++ make cmake git curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /home/coder/project && chown -R coder:coder /home/coder/project
USER coder
WORKDIR /home/coder/project
EXPOSE 8080
ENV PASSWORD=cloudlab123
ENTRYPOINT ["/usr/bin/entrypoint.sh"]
CMD ["--bind-addr", "0.0.0.0:8080", "--auth", "password", "/home/coder/project"]
