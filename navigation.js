const menu = document.querySelector(".menu");
const sectionsMenu = document.querySelector("#sections");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  sectionsMenu.classList.toggle("expanded", open);
}
menu.addEventListener("click", () => toggleMenu(!sectionsMenu.classList.contains("expanded")));
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sectionsMenu.classList.contains("expanded")) {
    toggleMenu(false);
    menu.focus();
  }
});
document.querySelector(".bar").addEventListener("focusout", (event) => {
  if (!event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
});
