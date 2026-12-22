/*
 * 로그인 상태 관리 (모든 페이지에서 공통으로 사용)
 * - 로그인 정보는 브라우저(localStorage)에 저장합니다.
 * - 사용법: Auth.login(), Auth.logout(), Auth.requireLogin(), Auth.api()
 */
var Auth = (function () {
  "use strict";

  var STORAGE_KEY = "signupTestSession";
  var cfg = SUPABASE_CONFIG;

  /* 저장된 로그인 정보 읽기 / 저장 / 지우기 */
  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(STORAGE_KEY);
  }

  function saveSession(data) {
    var metadata = (data.user && data.user.user_metadata) || {};
    var expiresAt = data.expires_at ||
      (Math.floor(Date.now() / 1000) + (data.expires_in || 3600));
    var session = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: expiresAt - 30,
      userId: data.user.id,
      nickname: metadata.nickname || "익명"
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    return session;
  }

  /* 요청 머리말 */
  function buildHeaders(token) {
    return {
      "Content-Type": "application/json",
      "apikey": cfg.anonKey,
      "Authorization": "Bearer " + (token || cfg.anonKey)
    };
  }

  /* 응답을 읽기 쉬운 형태로 바꾸기 */
  function parseResponse(response) {
    return response.text().then(function (text) {
      var data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (error) {
          data = text;
        }
      }
      return {
        ok: response.ok,
        status: response.status,
        data: data,
        range: response.headers.get("Content-Range")
      };
    });
  }

  /* 영어 오류 문구를 쉬운 한국어로 바꾸기 */
  function translateLoginError(message) {
    var text = (message || "").toLowerCase();
    if (text.indexOf("invalid login") !== -1) {
      return "이메일 또는 비밀번호가 올바르지 않습니다.";
    }
    if (text.indexOf("not confirmed") !== -1) {
      return "이메일 확인이 필요한 계정입니다. 관리자에게 문의해 주세요.";
    }
    if (text.indexOf("rate limit") !== -1) {
      return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    }
    return "로그인에 실패했습니다. (" + message + ")";
  }

  /* 로그인 */
  function login(email, password) {
    return fetch(cfg.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ email: email, password: password })
    }).then(parseResponse).then(function (response) {
      if (!response.ok) {
        var data = response.data || {};
        var message = data.msg || data.error_description || data.message || "알 수 없는 오류";
        throw new Error(translateLoginError(message));
      }
      return saveSession(response.data);
    });
  }

  /* 로그아웃 */
  function logout() {
    var session = getSession();
    clearSession();
    if (session) {
      fetch(cfg.url + "/auth/v1/logout", {
        method: "POST",
        headers: buildHeaders(session.accessToken)
      }).catch(function () {});
    }
    window.location.replace("index.html");
  }

  /* 로그인이 안 되어 있으면 로그인 화면으로 보내기 */
  function goLogin() {
    clearSession();
    window.location.replace("login.html");
  }

  function requireLogin() {
    if (!getSession()) {
      window.location.replace("login.html");
      return false;
    }
    return true;
  }

  /* 로그인 유지 시간이 지났으면 새로 갱신 */
  function ensureFreshSession() {
    var session = getSession();
    if (!session) {
      return Promise.resolve(null);
    }
    if (Math.floor(Date.now() / 1000) < session.expiresAt) {
      return Promise.resolve(session);
    }
    return fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({ refresh_token: session.refreshToken })
    }).then(parseResponse).then(function (response) {
      if (!response.ok) {
        clearSession();
        return null;
      }
      return saveSession(response.data);
    }).catch(function () {
      return session;
    });
  }

  /* 로그인한 사용자 권한으로 데이터 요청 보내기 */
  function api(path, options) {
    options = options || {};
    return ensureFreshSession().then(function (session) {
      /* 로그인 없이 읽기만 허용하는 요청은 공개용 키로 보냄 */
      if (!session && !options.allowAnonymous) {
        goLogin();
        throw new Error("로그인이 필요합니다.");
      }
      var headers = buildHeaders(session ? session.accessToken : null);
      if (options.prefer) {
        headers["Prefer"] = options.prefer;
      }
      return fetch(cfg.url + path, {
        method: options.method || "GET",
        headers: headers,
        body: options.body ? JSON.stringify(options.body) : undefined
      });
    }).then(parseResponse).then(function (response) {
      if (response.status === 401) {
        if (options.allowAnonymous) {
          clearSession();
        } else {
          goLogin();
        }
      }
      return response;
    });
  }

  /* 화면 위쪽에 닉네임과 로그아웃 버튼 연결 */
  function setupHeader() {
    var session = getSession();
    var menuIn = document.getElementById("menu-in");
    var menuOut = document.getElementById("menu-out");
    var nameBox = document.getElementById("user-name");
    var logoutButton = document.getElementById("logout-button");

    /* 로그인 상태에 따라 메뉴를 바꿔서 보여줌 */
    if (menuIn) {
      menuIn.hidden = !session;
    }
    if (menuOut) {
      menuOut.hidden = !!session;
    }
    if (nameBox && session) {
      nameBox.textContent = session.nickname + "님";
    }
    if (logoutButton) {
      logoutButton.addEventListener("click", logout);
    }
  }

  return {
    login: login,
    logout: logout,
    clearSession: clearSession,
    getSession: getSession,
    requireLogin: requireLogin,
    api: api,
    setupHeader: setupHeader
  };
})();
