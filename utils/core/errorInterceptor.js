const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  red: "\x1b[31m",
  yellow: "\x1b[33m"
};

const originalConsoleWarn = console.warn.bind(console);

console.warn = function (...args) {
  const formattedArgs = args.map(arg => {
    if (arg && typeof arg === 'object') {
      if (arg instanceof Error) {
        return arg.stack || `${arg.name}: ${arg.message}`;
      }
    }
    return arg;
  });

  if (formattedArgs.length > 0) {
    let firstArg = formattedArgs[0];
    if (typeof firstArg === 'string') {
      firstArg = `${colors.yellow}${colors.bold}⚠ [WARN]${colors.reset} ${colors.yellow}${firstArg}`;
      formattedArgs[0] = firstArg;
    } else {
      formattedArgs.unshift(`${colors.yellow}${colors.bold}⚠ [WARN]${colors.reset}`);
    }
  }

  const styledArgs = formattedArgs.map((arg, idx) => {
    if (idx === 0) return arg;
    if (typeof arg === 'string') {
      return `${colors.yellow}${arg}${colors.reset}`;
    }
    return arg;
  });

  styledArgs.push(colors.reset);

  originalConsoleWarn.apply(console, styledArgs);
};
