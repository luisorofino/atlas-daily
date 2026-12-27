# For the laptop only: runs the Vite dev server. Hosting serves the built files instead.
FROM node:22-slim
# Packages are installed in /app and the source is mounted at /app/web. Node looks
# in parent folders, so nothing has to be created inside your source folder.
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && chown -R node:node /app
# The "node" user is uid 1000, like the laptop user.
USER node
WORKDIR /app/web
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
