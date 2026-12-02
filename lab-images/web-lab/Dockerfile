FROM codercom/code-server:latest

USER root

RUN apt-get update && apt-get install -y \
    python3 \
    curl \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && npm install -g http-server \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /home/coder/project/web

RUN chown -R coder:coder /home/coder/project

USER coder

WORKDIR /home/coder/project/web

RUN printf '%s\n' \
'<!DOCTYPE html>' \
'<html>' \
'<head>' \
'  <meta charset="UTF-8">' \
'  <meta name="viewport" content="width=device-width, initial-scale=1.0">' \
'  <title>CloudLabX Web Lab</title>' \
'  <link rel="stylesheet" href="style.css">' \
'</head>' \
'<body>' \
'  <div class="container">' \
'    <h1>CloudLabX Web Development Lab</h1>' \
'    <p>Build, edit and preview your website in real time.</p>' \
'    <button onclick="showMessage()">Test JavaScript</button>' \
'    <p id="message"></p>' \
'  </div>' \
'  <script src="script.js"></script>' \
'</body>' \
'</html>' > index.html

RUN printf '%s\n' \
'* {' \
'  box-sizing: border-box;' \
'}' \
'body {' \
'  margin: 0;' \
'  font-family: Arial, sans-serif;' \
'  background: #f4f7fb;' \
'}' \
'.container {' \
'  width: 80%;' \
'  max-width: 800px;' \
'  margin: 100px auto;' \
'  padding: 50px;' \
'  text-align: center;' \
'  background: white;' \
'  border-radius: 20px;' \
'  box-shadow: 0 10px 30px rgba(0,0,0,0.1);' \
'}' \
'h1 {' \
'  margin-bottom: 15px;' \
'}' \
'button {' \
'  padding: 12px 25px;' \
'  border: none;' \
'  border-radius: 8px;' \
'  cursor: pointer;' \
'  font-size: 16px;' \
'}' > style.css

RUN printf '%s\n' \
'function showMessage() {' \
'  document.getElementById("message").textContent = "JavaScript is working successfully!";' \
'}' > script.js

EXPOSE 8080
EXPOSE 3000

ENTRYPOINT []

CMD ["sh", "-c", "http-server /home/coder/project/web -p 3000 & exec code-server --bind-addr 0.0.0.0:8080 /home/coder/project/web"]