FROM cloudlab-devops:3.0

USER root

# Create a dedicated non-root user for Gitea
RUN useradd --system --create-home --shell /bin/bash git \
    && mkdir -p /data/gitea /etc/gitea \
    && chown -R git:git /data/gitea /etc/gitea

# Gitea - Git web interface
RUN wget -O /usr/local/bin/gitea https://dl.gitea.com/gitea/1.24.6/gitea-1.24.6-linux-amd64 \
    && chmod +x /usr/local/bin/gitea

# Portainer - Docker web interface
RUN wget -O /tmp/portainer.tar.gz \
    https://github.com/portainer/portainer/releases/download/2.45.1/portainer-2.45.1-linux-amd64.tar.gz \
    && tar -xzf /tmp/portainer.tar.gz -C /tmp \
    && mv /tmp/portainer/portainer /usr/local/bin/portainer \
    && chmod +x /usr/local/bin/portainer \
    && rm -rf /tmp/portainer /tmp/portainer.tar.gz \
    && mkdir -p /data/portainer

# Git demo repository
RUN mkdir -p /home/coder/project/git-demo

RUN printf '%s\n' \
'#!/bin/bash' \
'echo "CloudLabX Git repository is working!"' \
'echo "Git version:"' \
'git --version' \
> /home/coder/project/git-demo/test-git.sh

RUN chmod +x /home/coder/project/git-demo/test-git.sh
RUN chown -R coder:coder /home/coder/project

EXPOSE 8080
EXPOSE 8081
EXPOSE 3000
EXPOSE 9000

ENTRYPOINT []

CMD ["sh", "-c", "java -jar /opt/jenkins.war --httpPort=8081 > /tmp/jenkins.log 2>&1 & su -s /bin/sh git -c 'gitea web --config /etc/gitea/app.ini --work-path /data/gitea' > /tmp/gitea.log 2>&1 & portainer --data /data/portainer -H unix:///var/run/docker.sock > /tmp/portainer.log 2>&1 & exec code-server --bind-addr 0.0.0.0:8080 /home/coder/project"]
