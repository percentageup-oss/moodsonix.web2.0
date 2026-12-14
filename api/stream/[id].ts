import streamHandler from '../stream';

export default async function handler(req: any, res: any) {
  return streamHandler(req, res);
}
