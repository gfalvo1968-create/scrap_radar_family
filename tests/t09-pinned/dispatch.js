window.addEventListener('load',async function(){
 const combined={board_type:'Synthetic offline device verification — not a live diagnosis',grade:'MEDIUM',confidence:60,score:3,same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}};
 window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{blocked:false,payload:{photo_count:6,views,combined}}}));
 await Promise.all(Array.from(document.querySelectorAll('#boardCaseReport .case-photo')).map(img=>img.decode()));
 document.getElementById('fixture-status').textContent='Six synthetic images decoded. Check the PDF on iPad.';
});
