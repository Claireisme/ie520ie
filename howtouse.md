# How To Use

## 一键启动

在 macOS Finder 里双击项目根目录下的：

```text
start-local.command
```

启动成功后，浏览器打开：

```text
http://localhost:3000
```

后台地址：

```text
http://localhost:3000/ie-admin
```

## 第一次使用

如果是第一次在这台电脑运行，先在项目目录执行一次：

```bash
npm install
```

之后就可以直接双击 `start-local.command`。

## 命令行启动

如果你更习惯用 Terminal，也可以这样启动：

```bash
cd /Users/claire/Downloads/Code/Ireland_Safety_Map_Requirements_CN
npm run dev
```

看到 `Ready` 后访问：

```text
http://localhost:3000
```

## 停止服务

在启动服务的 Terminal 窗口里按：

```text
Control + C
```

如果是双击 `start-local.command` 打开的窗口，也是在那个窗口里按 `Control + C`。

## 常用检查

完整校验：

```bash
npm run validate
```

注意：`npm run validate` 会执行 production build。build 后如果本地开发页偶尔变成 500，停止当前 dev server 后重新运行 `npm run dev` 或重新双击 `start-local.command` 即可。

## 生产部署启动

线上不要使用：

```bash
npm run dev
```

生产环境应使用部署平台的 Next.js build/start 流程，或手动执行：

```bash
npm run build
npm run start
```

上线前必须在部署平台环境变量中设置：

```text
ADMIN_TOKEN=一个足够长的随机安全字符串
NEXT_PUBLIC_MAP_TILE_URL=生产允许使用的地图瓦片地址
NEXT_PUBLIC_MAP_ATTRIBUTION=对应地图服务的署名文本
```

如果要开启在线地址解析，再设置：

```text
GEOCODING_PROVIDER=nominatim
NOMINATIM_USER_AGENT=项目名/版本 联系邮箱或网站
```

当前地图分数、GDA 候选犯罪率和警报仍是非生产级原型数据。正式公开前应确认 `/disclaimer`、`/privacy`、地图瓦片授权、后台 token、反馈接口限流和线上 smoke test 都已完成。

## 推荐上线方式：Vercel Public Beta

当前项目第一版上线建议用 Vercel：

1. 把项目推到 GitHub。
2. 在 Vercel 新建项目并导入该 GitHub repo。
3. Framework 选择 `Next.js`。
4. Build command 使用 `npm run build`。
5. 在 Vercel 的 Environment Variables 里设置：

```text
ADMIN_TOKEN=一个足够长的随机安全字符串
NEXT_PUBLIC_MAP_TILE_URL=生产允许使用的地图瓦片地址
NEXT_PUBLIC_MAP_ATTRIBUTION=对应地图服务的署名文本
```

6. 部署完成后，按 `docs/launch-checklist.md` 做线上 smoke test。

自动 smoke test 命令：

```bash
npm run smoke -- https://你的线上域名
```

Cloudflare 可以作为后续方案，等需要 Turnstile、Workers、D1/KV/R2 或边缘 API 时再迁移更合适。
