FROM quay.io/jupyter/scipy-notebook:latest
WORKDIR /home/jovyan/work
RUN fix-permissions /home/jovyan/work
EXPOSE 8888
CMD ["start-notebook.py", "--ServerApp.ip=0.0.0.0", "--ServerApp.port=8888", "--ServerApp.allow_origin=*", "--ServerApp.root_dir=/home/jovyan/work"]
