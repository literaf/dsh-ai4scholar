# Corresponding source / 对应源码

Package: **dsh-ai4scholar@0.8.10**

The npm package includes the matching TypeScript source in `src/`, an exact lockfile copy in `source-build/pnpm-lock.yaml.txt`, TypeScript and browser-bundle build configurations, required build scripts, assets, locale files and license notices. The lockfile uses a `.txt` suffix because npm excludes the original filename. The source and compiled plugin are distributed together in the same immutable versioned archive:

- [Download dsh-ai4scholar 0.8.10, including source](https://registry.npmjs.org/dsh-ai4scholar/-/dsh-ai4scholar-0.8.10.tgz)
- [Development repository](https://github.com/literaf/dsh-ai4scholar) — development branches may differ from this package.

Access to source does not require an AI4Scholar API key or paid subscription. To rebuild from the unpacked npm archive, use Node.js 22.19 or later and pnpm 10:

```sh
cp source-build/pnpm-lock.yaml.txt pnpm-lock.yaml
pnpm install --frozen-lockfile --ignore-scripts
pnpm run clean
pnpm run build
pnpm run typecheck
```

The lockfile identifies the upstream dependency versions. Runtime and bundled dependencies retain their own notices; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Development test fixtures and local acceptance reports are not part of the distribution. Rebuilding does not require a paid API request.

Distributors of modified versions must provide the Corresponding Source of their own version as required by AGPL; this upstream archive alone does not provide their modifications.

## 中文

本包 **dsh-ai4scholar@0.8.10** 已附带对应的 `src/` TypeScript 源码、依赖锁文件、构建配置、必要脚本、资源、本地化文件及许可说明。锁文件完整保存在 `source-build/pnpm-lock.yaml.txt`，使用 `.txt` 后缀是为了避开 npm 对原始文件名的自动排除；重建前按上方命令恢复即可。源码与编译后的插件包含在同一个固定版本 npm 压缩包中，可从上方链接直接下载；开发仓库的分支可能与此版本不同。

获取源码无需 API 密钥或付费账号。解压 npm 包后，按上方命令安装锁定依赖并构建即可。开发测试素材和本地验收报告不随包分发；重新构建不需要付费 API 请求。

分发修改版或在适用场景中通过网络提供修改版时，需要按 AGPL 提供该修改版的对应源码，不能只链接未包含自身改动的上游版本。
