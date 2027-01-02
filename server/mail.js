// 가입 인증코드 메일. 보내는 계정은 Render의 MAIL_USER, MAIL_PASSWORD에만 있다(Gmail이면 앱 비밀번호).
import nodemailer from 'nodemailer';
import {config} from './config.js';
import {ko} from '../public/js/lang.js';

export const mailReady = () => Boolean(config.mailUser && config.mailPassword);
let post;
export async function sendCode(to, code) {
  post ??= nodemailer.createTransport({host: config.mailHost, port: config.mailPort, secure: config.mailPort === 465, requireTLS: config.mailPort === 587, auth: {user: config.mailUser, pass: config.mailPassword}, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12_000});
  await post.sendMail({
    from: {name: 'EasyMate', address: config.mailUser}, to: {name: '', address: to}, subject: ko`EasyMate 인증코드 ${code}`,
    text: ko`EasyMate 가입 인증코드는 ${code}예요.\n\n10분 안에 가입 화면에 넣어 주세요. 가입하려던 것이 아니라면 이 메일은 무시해도 돼요. 코드를 넣지 않으면 계정이 만들어지지 않아요.\n\n${config.siteUrl}`,
    html: ko`<div style="max-width:440px;margin:0 auto;padding:32px 20px;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#141414;line-height:1.6"><p style="margin:0 0 20px;font-size:18px;font-weight:700">EasyMate</p><p style="margin:0 0 12px;font-size:16px">가입 화면에 이 숫자를 넣어 주세요.</p><p style="margin:0 0 20px;font-size:36px;font-weight:700;letter-spacing:6px">${code}</p><p style="margin:0;font-size:14px;color:#616161">10분 동안 쓸 수 있어요. 가입하려던 것이 아니라면 이 메일은 무시해도 돼요. 코드를 넣지 않으면 계정이 만들어지지 않아요.</p></div>`,
  });
}
