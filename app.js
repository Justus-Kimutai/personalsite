const toogle_Btn = document.querySelector(".nav-toggle__btn")
const navLinks = document.querySelectorAll(".nav__list .nav__item")
const nav = document.querySelector(".nav")
const header = document.querySelector('header')
theEnd = 0;
toogle_Btn.addEventListener('click', () => {
   document.body.classList.toggle("nav-open");
   document.body.classList.toggle("no-scroll"); // 👈 prevent scroll

   navLinks.forEach((link, index) => {
       if (link.style.animation) {
           link.style.animation = '';
       } else {
           link.style.animation = `nav__link--fade .5s ease forwards ${index / 7 + .5}s`;
       }
   });
});

navLinks.forEach(link => {
   link.addEventListener('click', () => {
       document.body.classList.remove('nav-open');
       document.body.classList.remove('no-scroll'); // 👈 re-enable scroll
       navLinks.forEach(link => link.style.animation = '');
   });
});

document.onclick = function closeNav(e) {
   if (!toogle_Btn.contains(e.target) && !nav.contains(e.target)) {
       document.body.classList.remove('nav-open');
       document.body.classList.remove('no-scroll'); // 👈 re-enable scroll
       navLinks.forEach(link => link.style.animation = '');
   }
}

 
window.addEventListener('scroll', ()=>{
   let scrollTop = window.pageXOffset || document.documentElement.scrollTop
   if(scrollTop > theEnd ){
      header.style.top = '-110px'
   }
   else{
      header.style.top = '0px'
   }
   theEnd = scrollTop
})


document.addEventListener('DOMContentLoaded', function() {
   const tools = [
     { icon: '<i class="fab fa-js-square"></i>', name: 'JavaScript' },
     { icon: '<i class="fab fa-react"></i>', name: 'React' },
     { icon: '<i class="fab fa-node-js"></i>', name: 'Node.js' },
     { icon: '<img src="https://vitejs.dev/logo.svg" alt="Vite" class="custom-icon">', name: 'Vite' },
     { icon: '<i class="fab fa-neos"></i>', name: 'Next.js' },
     { icon: '<i class="fas fa-cloud"></i>', name: 'Cloudflare' },
     { icon: '<i class="fab fa-linux"></i>', name: 'Linux' },
     { icon: '<img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTgrNRXpqTDvCfa43rwYd09pt_MpJLV41HrPw&s" alt="Postman" class="custom-icon">', name: 'Postman' },
     { icon: '<img src="https://www.drupal.org/files/project-images/screenshot_361.png" alt="Tailwind" class="custom-icon">', name: 'Tailwind' },
     { icon: '<i class="fab fa-python"></i>', name: 'Python' },
     { icon: '<i class="fab fa-git-alt"></i>', name: 'Git' },
     { icon: '<i class="fab fa-github"></i>', name: 'GitHub' },
     { icon: '<i class="fab fa-figma"></i>', name: 'Figma' },
     { icon: '<i class="fab fa-adobe"></i>', name: 'Adobe Suite' },
     { icon: '<i class="fas fa-code"></i>', name: 'VS Code' }
   ];
 
   const track = document.querySelector('.tools-track');
   const container = document.querySelector('.tools-container');
   
   // Double the tools for seamless looping
   const doubledTools = [...tools, ...tools];
   
   // Create tool items
   doubledTools.forEach(tool => {
     const toolItem = document.createElement('div');
     toolItem.className = 'tool-item';
     toolItem.innerHTML = `${tool.icon}<span>${tool.name}</span>`;
     track.appendChild(toolItem);
   });
 
   // Animation logic
   let speed = 1; // pixels per frame (adjust for speed)
   let position = 0;
   const trackWidth = track.scrollWidth / 2; // Since we doubled the items
   
   function animate() {
     position -= speed;
     
     // Reset position when half way
     if (position < -trackWidth) {
       position = 0;
     }
     
     track.style.transform = `translateX(${position}px)`;
     requestAnimationFrame(animate);
   }
   
   // Start animation
   requestAnimationFrame(animate);
   
   // Pause on hover
   container.addEventListener('mouseenter', () => speed = 0);
   container.addEventListener('mouseleave', () => speed = 1);
 });