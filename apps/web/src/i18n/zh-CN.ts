/* Chinese is written first; en.ts must have exactly the same keys (the type checker enforces it). */
export const zhCN = {
  appName: "PlateRelay",
  notBuilt: "此页面尚未完成",
  account: {
    roleAndUsername: "{{role}} · @{{username}}",
  },
  theme: {
    system: "主题：跟随系统",
    light: "主题：浅色",
    dark: "主题：深色",
  },
  roles: {
    APPLICANT: "用户",
    STAFF: "操作员",
    ADMIN: "管理员",
  },
  nav: {
    overview: "概况",
    submit: "提交",
    orders: "我的订单",
    me: "我的",
    notifications: "通知",
    notificationsUnread: "通知，有未读",
    signIn: "登录",
    signOut: "退出登录",
    console: "控制台",
    leaveConsole: "离开控制台",
    applicantNav: "主导航",
    consoleNav: "控制台导航",
    todo: "待办",
    review: "审核",
    consoleOrders: "订单",
    printers: "打印机",
    pickup: "取件",
    more: "更多",
    manage: "管理",
    system: "系统",
    catalog: "耗材目录",
    form: "申请表单",
    announcements: "公告",
    users: "用户",
    daemons: "守护进程",
    audit: "审计日志",
    settings: "系统设置",
  },
};

export type Messages = typeof zhCN;
