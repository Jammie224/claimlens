const amount = document.querySelector("#amount");
const result = document.querySelector("#result");

function compareAmount() {
  const value = Number(amount.value);
  const difference = value - 150;
  document.querySelector("#amountText").value = "$" + value;
  amount.setAttribute("aria-valuetext", value + " Canadian dollars");
  result.classList.toggle("match", difference === 0);
  result.textContent = difference === 0 ? "The claim matches the items."
    : "$" + Math.abs(difference) + (difference > 0 ? " over" : " under") + " the item total";
}
amount.oninput = compareAmount;
compareAmount();
