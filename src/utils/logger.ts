const levels = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
} as const;

const currentLevel = process.env.NODE_ENV === 'production' ? levels.INFO : levels.DEBUG;

function formatMessage(level: string, message: string, ...args: unknown[]): string {
  const timestamp = new Date().toISOString();
  const formattedArgs = args.length
    ? ' ' + args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
    : '';
  return `[${timestamp}] [${level}] ${message}${formattedArgs}`;
}

const logger = {
  debug: (msg: string, ...args: unknown[]) => {
    if (currentLevel <= levels.DEBUG)
      console.log('\x1b[36m' + formatMessage('DEBUG', msg, ...args) + '\x1b[0m');
  },
  info: (msg: string, ...args: unknown[]) => {
    if (currentLevel <= levels.INFO)
      console.log('\x1b[32m' + formatMessage('INFO', msg, ...args) + '\x1b[0m');
  },
  warn: (msg: string, ...args: unknown[]) => {
    if (currentLevel <= levels.WARN)
      console.warn('\x1b[33m' + formatMessage('WARN', msg, ...args) + '\x1b[0m');
  },
  error: (msg: string, ...args: unknown[]) => {
    if (currentLevel <= levels.ERROR)
      console.error('\x1b[31m' + formatMessage('ERROR', msg, ...args) + '\x1b[0m');
  },
};

export default logger;
module.exports = logger;
