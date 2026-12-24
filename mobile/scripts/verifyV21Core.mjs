// mobile/scripts/verifyV21Core.mjs
// LIFE PACK V2.1 自动化资产与核心领域规则验证套件
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { inspectIpRefs, FIXED_IP_CATALOG } from '../../managment/server/services/ipRefs.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOBILE_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(MOBILE_ROOT, '..');

let passed = 0;
function check(label, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${label}`);
}

console.log('=== LIFE PACK V2.1 静态资产与战略合规范性校验 ===');

// 1. 校验 24 张真实分层图与 curatedCatalog.ts 完整性
const catalogPath = path.join(MOBILE_ROOT, 'src', 'data', 'curatedCatalog.ts');
const catalogText = fs.readFileSync(catalogPath, 'utf8');

check('curatedCatalog.ts 包含全部 4 个 6 张主题系列与 24 张审核通过的真实卡', () => {
  const approvedMatches = catalogText.match(/editorialStatus:\s*'approved'/g) || [];
  assert.equal(approvedMatches.length, 24, `期望 24 张 approved 卡，实际 ${approvedMatches.length}`);

  const seriesIds = ['series-01-lanmei', 'series-02-roam', 'series-03-taste', 'series-04-seasonal'];
  for (const sid of seriesIds) {
    assert.ok(catalogText.includes(`id: '${sid}'`), `缺少系列 ${sid}`);
  }

  const forbiddenLegacyIps = ['sprout', 'moko', 'foxton', 'char-paku', 'char-luna', 'char-mori'];
  for (const oldIp of forbiddenLegacyIps) {
    assert.ok(!catalogText.includes(`'${oldIp}'`), `检测到残留旧动物 IP: ${oldIp}`);
  }

  // 确认没有任何旧等级字段
  assert.ok(!catalogText.includes('rarityTag:'), 'curatedCatalog 不应包含旧 rarityTag');
  assert.ok(!catalogText.includes('tier:'), 'curatedCatalog 不应包含旧 tier');
});

check('curatedCatalog.ts 引用的所有真实分层图片文件在磁盘中 100% 存在', () => {
  const reqRegex = /require\('(\.\.\/\.\.\/assets\/[^']+)'\)/g;
  const refs = new Set();
  let m;
  while ((m = reqRegex.exec(catalogText)) !== null) {
    refs.add(m[1]);
  }
  assert.ok(refs.size >= 48, `引用的分层资源数过少: ${refs.size}`);
  for (const rel of refs) {
    const abs = path.resolve(path.dirname(catalogPath), rel);
    assert.ok(fs.existsSync(abs), `缺失卡面分层素材文件: ${abs}`);
  }
});

// 2. 校验 4 个 3D 潮玩毕业奖励模型在两端均就绪
check('4 个角色 3D 毕业手办模型 (.glb) 在 mobile 与 managment 均完整就绪', () => {
  const glbs = ['blueberry.glb', 'yunmeng.glb', 'molo.glb', 'shuidi.glb'];
  for (const name of glbs) {
    const mobileGlb = path.join(MOBILE_ROOT, 'public', 'models', name);
    const studioGlb = path.join(WORKSPACE_ROOT, 'managment', 'public', 'models', 'characters', name);
    assert.ok(fs.existsSync(mobileGlb) && fs.statSync(mobileGlb).size > 1024 * 1024, `mobile 缺失 3D 模型: ${name}`);
    assert.ok(fs.existsSync(studioGlb) && fs.statSync(studioGlb).size > 1024 * 1024, `managment 缺失 3D 模型: ${name}`);
  }
});

// 3. 校验 managment IP 参考图与目录对齐 4 位真实原创 IP
check('managment IP 固定目录已切换为 蓝莓/云梦/蘑乐/水滴 且 4 张参考原图全部就绪', () => {
  const ids = FIXED_IP_CATALOG.map((x) => x.ipId);
  assert.deepEqual(ids, ['lanmei', 'yunmeng', 'molo', 'shuidi']);
  const report = inspectIpRefs(path.join(WORKSPACE_ROOT, 'managment', 'data', 'ip-refs'));
  assert.equal(report.allReady, true, `存在缺失参考图: ${report.missingFiles.join(', ')}`);
  assert.equal(report.readyCount, 4);
});

// 4. 校验关键产品底线（每日一抽、零假卡、无彩带、默认隐私分享、3 Tab 架构）
check('移动端已彻底移除每日无限重抽、彩带粒子、等级 XP 与默认假藏卡', () => {
  const openingSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'app', 'pack', 'opening.tsx'), 'utf8');
  assert.ok(!openingSrc.includes('handleDrawAgain'), '开包页仍含再抽一张入口');
  assert.ok(!openingSrc.includes('DRAFT_PICK'), '开包页仍含命运3选1');
  assert.ok(!openingSrc.includes('CosmicParticles'), '开包页仍含霓虹粒子');

  const packHtmlSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'utils', 'mobilePackStageHtml.ts'), 'utf8');
  assert.ok(!packHtmlSrc.includes('streamers'), '撕包舞台仍含廉价彩带流苏');
  assert.ok(packHtmlSrc.includes('emerging-card'), '撕包舞台缺少实体卡背滑出层');

  const homeSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'app', '(tabs)', 'index.tsx'), 'utf8');
  assert.ok(!homeSrc.includes('swapPendingQuest'), '首页仍含换一张重抽');
  assert.ok(!homeSrc.includes('OnboardingRitualModal'), '首页仍含首启问卷弹窗');

  const tabBarSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'components', 'BottomTabBar.tsx'), 'utf8');
  assert.ok(!tabBarSrc.includes("key: 'tasks'"), '底栏仍含旧任务 Tab');

  const shareSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'components', 'SharePosterModal.tsx'), 'utf8');
  assert.ok(shareSrc.includes('useState(false)'), '分享弹窗必须默认关闭附带私密笔记');

  const sharePageSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'app', 'share', '[shareId].tsx'), 'utf8');
  assert.ok(!sharePageSrc.includes('drawFromPack'), '分享落地页仍含免费多抽漏洞');
  assert.ok(!sharePageSrc.includes('AchievementService'), '分享落地页仍含扫码加 XP');

  const colSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'services', 'CollectionRepository.ts'), 'utf8');
  assert.ok(!colSrc.includes('INITIAL_USER_INSTANCES'), 'CollectionRepository 仍引用假初始卡');
});

check('V3.0/V4.0 资产完备：开屏页、Transit 首页、MindStone 2.5D、Airbnb 火漆印、PicoCam 拍照、Retro Share 与 3D 护照卡册', () => {
  const spiritImg = path.join(MOBILE_ROOT, 'assets', 'spirit', 'ling_spirit.jpg');
  assert.ok(fs.existsSync(spiritImg) && fs.statSync(spiritImg).size > 10000, '缺失「灵」参考图资产');
  const passportSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'components', 'PassportAlbumBook.tsx'), 'utf8');
  assert.ok(passportSrc.includes('duo_stamp') && passportSrc.includes('isUvDarkPage'), '护照卡册缺少方案 A 双页与限定 UV 暗页');
  const cameraSrc = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'components', 'MemoryCastingStage.tsx'), 'utf8');
  assert.ok(cameraSrc.includes('完成一件事就很好') && cameraSrc.includes('printerSlot'), '拍立得仪式缺少吐片显影与标题');

  // V4.0 七大参考组件完整性检查
  const requiredV4Files = [
    'src/components/AppleInvitesSplash.tsx',
    'src/components/GoldWaxSeal.tsx',
    'src/utils/mindstoneVectors.ts',
    'src/components/CollectorBookAlbum.tsx',
    'src/components/RetroShareQrModal.tsx',
    'src/services/PhotoJournalRepository.ts',
    'src/app/(tabs)/camera.tsx',
  ];
  for (const rel of requiredV4Files) {
    const abs = path.join(MOBILE_ROOT, rel);
    assert.ok(fs.existsSync(abs), `缺失 V4.0 核心组件: ${rel}`);
  }
  const tabBar = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'components', 'BottomTabBar.tsx'), 'utf8');
  assert.ok(tabBar.includes("key: 'camera'"), 'BottomTabBar 缺少拍照 Tab');
  const home = fs.readFileSync(path.join(MOBILE_ROOT, 'src', 'app', '(tabs)', 'index.tsx'), 'utf8');
  assert.ok(home.includes('SUNBURST_WEDGES') && home.includes('PACK_FRONT_ASSET'), '首页缺少 Transit 射线与卡包英雄位');
});

console.log(`\n全部 ${passed} 项静态资产与 V2.1 战略规范校验 100% 通过！`);
