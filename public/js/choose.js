const choices = document.querySelector("#choices");
const reset = document.querySelector("#reset");

async function demo(action, username) {
  try {
    const response = await fetch("/api/" + action, {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({username})
    });
    if (!response.ok) throw Error((await response.json()).message);
    location.replace("/");
  } catch (error) {
    document.querySelector('[role="alert"]').textContent = error.message;
  }
}

choices.onclick = event => {
  const button = event.target.closest("button");
  if (button) demo("demo",button.value);
};
reset.onclick = () => {
  if (confirm("Clear your changes and restore the eight sample claims?")) demo("reset");
};

fetch("/api/demo").then(response => response.json()).then(users => {
  reset.hidden = !users.length;
  for (const user of users.slice(2)) {
    const button = document.createElement("button");
    button.value = user.username;
    button.textContent = user.username + " · Reviewer";
    choices.append(button);
  }
}).catch(() => {
  document.querySelector('[role="alert"]').textContent = "Reload to see your reviewers.";
});
choices.querySelectorAll("button").forEach(button => button.disabled = false);
