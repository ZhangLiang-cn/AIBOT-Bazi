#!/usr/bin/env node
'use strict';

// Install or verify the exact runtime dependency for this WorkBuddy Skill.
// This script never installs Node.js/npm and never runs package lifecycle scripts.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PACKAGE = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const DEP_NAME = 'lunar-javascript';
const EXPECTED = PACKAGE.dependencies && PACKAGE.dependencies[DEP_NAME];
const CHECK_ONLY = process.argv.includes('--check');

function output(data) {
  process.stdout.write(JSON.stringify(data, null, 2) + '\n');
}

function fail(message, code, details) {
  output({ ok: false, code, message, details: details || undefined, skillRoot: ROOT });
  process.exitCode = 1;
}

function installedVersion() {
  const packagePath = path.join(ROOT, 'node_modules', DEP_NAME, 'package.json');
  if (!fs.existsSync(packagePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(packagePath, 'utf8')).version || null;
  } catch (_) {
    return 'INVALID_PACKAGE_JSON';
  }
}

function runNpm(args) {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  return spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    shell: process.platform === 'win32',
    timeout: 10 * 60 * 1000,
    maxBuffer: 8 * 1024 * 1024
  });
}

function main() {
  if (!EXPECTED) return fail(`package.json 未声明 ${DEP_NAME}`, 'PACKAGE_CONFIG_ERROR');

  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 20) {
    return fail(`需要 Node.js 20 或更高版本；当前为 ${process.versions.node}。本技能不会自行安装或升级 Node.js。`, 'NODE_VERSION_UNSUPPORTED');
  }

  const before = installedVersion();
  if (CHECK_ONLY) {
    if (before === EXPECTED) return output({ ok: true, code: 'DEPENDENCY_READY', message: `${DEP_NAME}@${EXPECTED} 已安装并通过版本检查。`, version: before, skillRoot: ROOT });
    return fail(before ? `检测到 ${DEP_NAME} 版本异常：${before}，要求 ${EXPECTED}。` : `尚未安装 ${DEP_NAME}@${EXPECTED}。`, 'DEPENDENCY_MISSING', { installedVersion: before, requiredVersion: EXPECTED });
  }

  const npm = runNpm(['--version']);
  if (npm.error || npm.status !== 0) {
    return fail('未能调用 npm。请先在 WorkBuddy 运行环境配置 Node.js 20+ 与 npm；本技能不会自行下载或安装系统运行时。', 'NPM_UNAVAILABLE', (npm.stderr || npm.error || npm.stdout || '').toString().trim());
  }

  // Always run npm install after explicit approval so every dependency declared
  // in package.json is present, not only the currently known BaZi engine.
  const install = runNpm(['install', '--no-audit', '--no-fund', '--ignore-scripts']);
  if (install.error || install.status !== 0) {
    return fail(`依赖安装失败，未进入出生资料询问阶段。${(install.stderr || install.error || install.stdout || '').toString().trim()}`, 'DEPENDENCY_INSTALL_FAILED', { exitCode: install.status, npmVersion: npm.stdout.trim() });
  }

  const after = installedVersion();
  if (after !== EXPECTED) {
    return fail(`安装命令已结束，但版本验收失败：检测到 ${after || '未安装'}，要求 ${EXPECTED}。`, 'DEPENDENCY_VERIFY_FAILED', { installedVersion: after });
  }

  return output({ ok: true, code: before === EXPECTED ? 'DEPENDENCY_READY' : 'DEPENDENCY_INSTALLED', message: `${DEP_NAME}@${EXPECTED} 已完成依赖安装/检查并通过版本验收。`, version: after, nodeVersion: process.version, npmVersion: npm.stdout.trim(), skillRoot: ROOT });
}

main();
