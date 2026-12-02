FROM codercom/code-server:latest
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    sqlite3 libsqlite3-dev git curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /home/coder/project && chown -R coder:coder /home/coder/project
USER coder
RUN code-server --install-extension alexcvzz.vscode-sqlite || true
WORKDIR /home/coder/project
EXPOSE 8080
ENV PASSWORD=cloudlab123
ENTRYPOINT ["/usr/bin/entrypoint.sh"]
CMD ["--bind-addr", "0.0.0.0:8080", "--auth", "password", "/home/coder/project"]
