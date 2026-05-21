import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

export const createGame = (payload) => api.post("/games", payload).then((r) => r.data);
export const joinGame = (code, nickname) =>
  api.post(`/games/${code}/join`, { nickname }).then((r) => r.data);
export const getState = (code, token) =>
  api.get(`/games/${code}/state`, { params: token ? { token } : {} }).then((r) => r.data);
export const submitAnswer = (code, body) =>
  api.post(`/games/${code}/answer`, body).then((r) => r.data);
export const hostStart = (code, host_token) =>
  api.post(`/games/${code}/host/start`, { host_token }).then((r) => r.data);
export const hostNavigate = (code, host_token, question_index) =>
  api.post(`/games/${code}/host/navigate`, { host_token, question_index }).then((r) => r.data);
export const hostLockRound = (code, host_token) =>
  api.post(`/games/${code}/host/lock-round`, { host_token }).then((r) => r.data);
export const hostGrade = (code, host_token, player_id, round_index, question_index, correct) =>
  api.post(`/games/${code}/host/grade`, { host_token, player_id, round_index, question_index, correct }).then((r) => r.data);
export const hostShowResults = (code, host_token) =>
  api.post(`/games/${code}/host/show-results`, { host_token }).then((r) => r.data);
export const hostNextRound = (code, host_token) =>
  api.post(`/games/${code}/host/next-round`, { host_token }).then((r) => r.data);
