# SB-8 手机网页部署说明

这是 GitHub Pages 静态版，上传后别人可以直接打开网页测试，不需要 Node 后端。

## 文件说明

- `index.html`：手机格式首页，介绍 SB-8 八个维度。
- `test.html`：独立测试页，包含 32 题、雷达图、报告和语录。
- `static-data.js`：题库、图片、计分算法、报告生成逻辑。
- `assets/`：已缓存的网上图片素材，避免部署后远程图片失效。

## GitHub Pages 部署

1. 新建或打开你的 GitHub 仓库。
2. 解压 `sb8-github-pages-fixed.zip`。
3. 把解压后“里面的文件”上传到仓库根目录，也就是让 `index.html` 直接出现在仓库首页文件列表里。
   不要只上传整个外层文件夹，也不要只上传 zip 文件。
4. 进入仓库 `Settings` -> `Pages`。
5. Source 选择 `Deploy from a branch`。
6. Branch 选择 `main`，目录选择 `/root`。
7. 保存后等待 GitHub 生成访问链接。

如果你上传后仓库里长这样，路径就是对的：

```text
index.html
test.html
404.html
styles.css
home.js
app.js
static-data.js
assets/
```

如果你上传后仓库里是这样：

```text
sb8-github-pages/
```

那访问地址就必须加文件夹名：`https://用户名.github.io/仓库名/sb8-github-pages/`。
更推荐把文件夹里面的文件移到仓库根目录。

如果你使用 GitHub Desktop，也可以把这些文件拖到仓库目录，提交并 Push。

## 注意

当前环境没有 `git` 和 `gh` 命令，所以我无法在这台机器上直接 push 到你的个人仓库。你提供仓库地址并确保本机安装/登录 GitHub 工具后，可以继续让我推送。
