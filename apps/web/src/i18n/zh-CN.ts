/* Chinese is written first; en.ts must have exactly the same keys (the type checker enforces it). */
export const zhCN = {
  common: {
    appName: "PlateRelay",
    notBuilt: "这一页还没做",
    theme: {
      system: "主题：跟随系统",
      light: "主题：浅色",
      dark: "主题：深色",
    },
  },
  nav: {
    overview: "概况",
    submit: "提交",
    orders: "我的订单",
    notifications: "通知",
    me: "我的",
    console: "控制台",
  },
};

export type Messages = typeof zhCN;
