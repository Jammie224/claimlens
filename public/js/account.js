async function accountRequest(path, data) {
  const response = await fetch("/api/" + path, data ? {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data)
  } : {});
  if (response.status === 204) return;
  const result = await response.json();
  if (response.status === 401 && path !== "login") location.replace("/login.html");
  if (!response.ok) throw Error(result.message);
  return result;
}

async function showMembers() {
  const list = document.querySelector("#members");
  const users = await accountRequest("users");
  list.replaceChildren();
  for (const user of users) {
    const row = document.createElement("div");
    row.className = "line";
    row.textContent = user.username;
    const role = document.createElement("b");
    role.textContent = user.role;
    row.append(role);
    list.append(row);
  }
}

async function startAccount() {
  const {user, setup, needsKey, demo} = await accountRequest("session");
  const login = document.querySelector("#login");
  if (login) {
    if (user) return location.replace("/");
    if (setup) {
      if (needsKey) {
        const label = document.createElement("label");
        label.textContent = "Setup key";
        label.innerHTML += '<input type="password" name="setupKey" required autocomplete="off">';
        login.prepend(label);
      }
      document.querySelector("h1").textContent = "Set up ClaimLens";
      document.querySelector("#intro").textContent = "Create your first admin account to manage reviewers.";
      login.querySelector("button").textContent = "Create admin account";
    } else {
      login.elements.password.autocomplete = "current-password";
      login.querySelector(".hint").hidden = true;
      login.elements.password.removeAttribute("minlength");
    }
    login.querySelector("button").disabled = false;
  } else {
    if (!user) return location.replace("/login.html");
    document.querySelector("#identity").textContent = user.username + " · " + user.role;
    if (demo) {
      document.querySelector("#logout").textContent = "Switch / sign out";
      document.querySelector("#identity").textContent += " · Demo";
      if (document.querySelector("#invite")) {
        document.querySelector("#invite [name=password]").closest("label").remove();
        document.querySelector("#invite .hint").textContent = "Use a fictional name. Switch accounts to try this reviewer.";
      }
      if (document.querySelector("#queue")) {
        document.querySelector("#queue p").textContent = "Try opening claim #4 and checking the $30 difference. Use fictional data only.";
      }
    }
    if (user.role === "Admin") {
      document.querySelectorAll("nav a, #edit, #delete, #create, #import").forEach(el => el.hidden = false);
    }
    document.querySelector("#logout").disabled = false;
    document.querySelector("#logout").onclick = async () => {
      try {
        await accountRequest("logout", {});
        location.replace("/login.html");
      } catch (error) {
        alert(error.message);
      }
    };
    if (!document.querySelector("#invite")) return;
    await showMembers();
  }

  const accountForm = login || document.querySelector("#invite");
  accountForm.hidden = false;
  accountForm.onsubmit = async event => {
    event.preventDefault();
    const button = accountForm.querySelector("button");
    const message = accountForm.querySelector('[role="alert"]');
    button.disabled = true;
    message.textContent = "";
    try {
      const data = Object.fromEntries(new FormData(accountForm));
      if (login) {
        if (setup) await accountRequest("setup", data);
        await accountRequest("login", data);
        location.replace("/");
      } else {
        await accountRequest("users", data);
        accountForm.reset();
        await showMembers();
      }
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
startAccount().catch(error => {
  const message = document.querySelector('[role="alert"]');
  if (message.closest("form[hidden]")) document.querySelector("#members").textContent = error.message;
  else message.textContent = error.message;
});
