export const cn = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ')
export const fmtUptime = (seconds: number) => `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
