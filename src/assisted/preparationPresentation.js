export const preparationSteps = [
  {id:'cafe', label:'Your business', eyebrow:'A little introduction', title:'Every good thing starts with your business.', description:'Prepare the details customers will see. Save privately at any stage.'},
  {id:'loyalty', label:'Your reward', eyebrow:'Give them a reason to return', title:'Make their next visit worth looking forward to.', description:'A simple reward. A little thank you. More familiar faces.'},
  {id:'branding', label:'Make it yours', eyebrow:'Made for your business', title:'Make it unmistakably yours.', description:'Their logo. Their colours. Their PocketStamp.'},
  {id:'customer', label:'Customer experience', eyebrow:'Their first hello', title:'This is what customers will see', description:'A warm welcome, from the first scan to their next reward.'},
  {id:'review', label:'Review preparation', eyebrow:'The whole picture', title:'Meet their PocketStamp.', description:'Review the private preparation. The owner controls their identity, agreement and payment.'},
];
export function stepForField(field) {
  if (field.startsWith('branding')) return 'branding';
  if (field.startsWith('join') || field.startsWith('poster')) return 'customer';
  if (field.startsWith('reward') || field === 'birthdayRewardsEnabled') return 'loyalty';
  if (field === 'ownerEmail') return 'review';
  return 'cafe';
}
