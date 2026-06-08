import { createLogger, format,transports } from 'winston';

//Debug Logger
//TODO:Change to rotating file for production
export const logger = createLogger({
    format: format.json(),
    transports: [
      new transports.Console(),
      new transports.File({ filename: 'logs/app.log' })
    ]
  });