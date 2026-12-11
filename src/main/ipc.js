import { ipcMain } from 'electron'
import { handle } from './core.js'

/**
 * ipc.js — IPC 채널 관리
 * renderer → main 요청을 core.js로 위임
 *
 * 채널 추가 시: CHANNELS 배열에 문자열만 추가
 */

const CHANNELS = [
  'course:list',
  'course:listFiles',
  'course:openFile',
  'course:sync',
  'course:syncStatus',
  'assignment:listCourses',
  'assignment:listByCourse',
  'assignment:open',
  'video:listCourses',
  'video:listByCourse',
  'video:open',
  'notice:list',
  'notice:open',
  'settings:get',
  'settings:setMainHotkey',
  'settings:resetMainHotkey',
  'settings:getLoginItem',
  'settings:setLoginItem',
  'timetable:list',
  'timetable:add',
  'timetable:remove',
  'grading:listCourses',
  'auth:status',
  'auth:login',
  'auth:logout',
  'credentials:get',
  'credentials:save',
  'credentials:clear'
]

export function registerIpcHandlers() {
  CHANNELS.forEach((channel) => {
    ipcMain.handle(channel, async (_event, payload) => {
      return handle(channel, payload)
    })
  })
}
