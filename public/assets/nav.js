const menu=document.querySelector('.menu-toggle');
if(menu)menu.addEventListener('click',()=>{
 const expanded=menu.getAttribute('aria-expanded')==='true';
 menu.setAttribute('aria-expanded',String(!expanded));document.getElementById('mainnav').classList.toggle('expanded',!expanded);
});
