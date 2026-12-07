export interface IpBehindTheScenesNote {
  ipId: 'sprout' | 'moko' | 'foxton' | 'molo';
  name: string;
  emoji: string;
  quote: string;
}

export interface PlayerLetterConfig {
  version: string;
  title: string;
  dateText: string;
  greeting: string;
  changelog: string[];
  ipNotes: IpBehindTheScenesNote[];
  signOff: string;
  socialAccounts: {
    xiaohongshuName: string;
    xiaohongshuId: string;
    bilibiliName: string;
    bilibiliUrl: string;
  };
}

export const PLAYER_LETTER: PlayerLetterConfig = {
  version: 'v1.2.0',
  title: '致城市奇遇探险家的一封信',
  dateText: '2026.12 · v1.2 更新手记',
  greeting:
    '谢天谢地你点开了这只小猫（而不是再拖延 5 分钟才出门）。这版我们忍住没写 5000 字背景故事，只把最能让生活多点盼头的小改动塞了进来：',
  changelog: [
    '把纯文本分享口令塞进了下水道：现在解封后直接导出「微信带二维码版」或「小红书防限流无码版」记忆海报，好友扫码就能偷窥你的奇遇手账并白嫖一包。',
    '卡册上线「趣味维度排行榜」：谁最荒谬、谁最治愈、谁 5 分钟就能速通、谁最社死，支持按 4 位 IP 主演一键盘点精神状态。',
    '上线「奇遇成就系统 & 系列集齐奖励」：纯拆包一分经验都不给，长按卡面左下角扇形封印解封才算数，集齐系列还能解锁专属流光框与限定盲盒。',
    '新增「命运 3 选 1」主题盲盒：拆出 3 张只留 1 张最想做的，另外 2 张原地化作星尘，绝不给你制造“打卡欠债”的班味焦虑。',
  ],
  ipNotes: [
    {
      ipId: 'foxton',
      name: '狐不服',
      emoji: '🎀',
      quote: '“他们总算把我歪掉的红领结修好了，顺便新增了专属流金边框，自己解封去拿，不谢。”',
    },
    {
      ipId: 'sprout',
      name: '芽芽',
      emoji: '🌱',
      quote: '“头顶小嫩芽已经准备好了，今天哪怕只下楼多看 3 分钟树叶也算超额完成哦！”',
    },
    {
      ipId: 'moko',
      name: '墨卷',
      emoji: '🎧',
      quote: '“……晚上十点后偷偷吃夜宵的时候记得打开「深夜暖光」卡背内衬，比较有仪式感。”',
    },
    {
      ipId: 'molo',
      name: '蘑乐',
      emoji: '🍄',
      quote: '“戴着大蘑菇帽抢镜成功！3 选 1 抽到我的时候请务必把我留下来，另外两张变成星星我也没意见！”',
    },
  ],
  signOff: '—— 一边修 Bug 一边给你画大饼的 LIFE PACK 主理人 ✧',
  socialAccounts: {
    xiaohongshuName: 'LIFE PACK 奇遇实验室',
    xiaohongshuId: 'LIFEPACK_LAB',
    bilibiliName: 'LIFE PACK 官方号',
    bilibiliUrl: 'https://space.bilibili.com/lifepack_official',
  },
};
