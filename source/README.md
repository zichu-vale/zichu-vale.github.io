# 初屿 · 张子初的个人空间

一座安静的小岛：心情、照片、音乐，和一块留言墙。
基于 [Hexo](https://hexo.io) + 自研主题 `chuyu`，托管在 GitHub Pages。

线上地址：<https://zichu-vale.github.io>

---

## 目录结构

```
├── _config.yml              # 站点配置（标题、作者、部署）
├── source/
│   ├── _data/
│   │   ├── moments.json     # 心情空间的条目
│   │   ├── gallery.json     # 相册（照片 / 引言卡片）
│   │   └── music.json       # 歌单
│   ├── _posts/              # 文章（Markdown）
│   ├── mood/ gallery/ music/ guestbook/ about/ studio/
│   └── images/gallery/      # 站点内置示例照片
└── themes/chuyu/
    ├── _config.yml          # 导航、引言、七牛云、giscus 配置
    ├── layout/              # EJS 模板
    └── source/{css,js}      # 样式与前端脚本
```

## 本地开发

```bash
npm install
npx hexo server        # http://localhost:4000
npx hexo generate      # 生成到 public/
```

## 部署

`main` 分支 = 构建产物（GitHub Pages 直接发布），`source` 分支 = 源码。

```bash
npx hexo clean && npx hexo generate
# 把 public/ 推到 main，把源码推到 source
```

## 写内容

| 想做的事 | 改哪里 |
| --- | --- |
| 加一条心情 | `source/_data/moments.json` |
| 加一张照片 / 一句引言 | `source/_data/gallery.json` |
| 加一首歌 | `source/_data/music.json` |
| 写文章 | `source/_posts/`，`hexo new post "标题"` |
| 改导航 / 口号 / 社交信息 | `themes/chuyu/_config.yml` |

心情条目的字段：

```json
{
  "date": "2026-11-28",
  "time": "22:41",
  "mood": "安静",
  "emoji": "🌙",
  "weather": "小雨 · 9℃",
  "place": "杭州 · 窗边",
  "text": "想写的话，支持换行"
}
```

## 七牛云直传

打开 <https://zichu-vale.github.io/studio/> 填写：

- **AccessKey / SecretKey**：七牛云「密钥管理」
- **空间名 Bucket**、**访问域名**（已绑定到该空间的域名）
- **存储区域**：z0 华东 / z1 华北 / z2 华南 / na0 北美 / as0 东南亚

保存后即可拖拽上传照片与音乐。原理是浏览器用 WebCrypto 现场算出上传凭证，
直接 `POST` 到 `up.qiniup.com`，不经过任何中转服务器：

```js
policy      = base64url(JSON.stringify({ scope: bucket, deadline: now + 3600 }))
sign        = base64url(HMAC_SHA1(secretKey, policy))
uploadToken = `${accessKey}:${sign}:${policy}`
```

> 密钥只存本机 localStorage，不会上传到任何地方；但仍建议使用只有该空间权限的子账号密钥。

上传后的文件在「工作室 → 导出清单 JSON」里导出，粘贴进 `_data/` 下的两个文件并重新构建，
访客才能在自己的浏览器里看到（本地清单只属于你这台设备）。

## 留言板

基于 [giscus](https://giscus.app)：留言变成 GitHub Discussions 的一条讨论。

仓库 Discussions 已开启，分类为 `General`。首次使用需要在仓库上安装 giscus 应用：

<https://github.com/apps/giscus/installations/new> —— 只勾选这个仓库，装完刷新即可。

## 许可

内容（文字、照片）版权归张子初所有；主题代码随意取用。
