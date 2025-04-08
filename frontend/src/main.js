const apiUrl = window.APP_CONFIG.API_URL;

fetch(`${apiUrl}`)
  .then(res => res.json())
  .then(data => {
    document.getElementById('message').textContent = data.message;
  })
  .catch(err => {
    document.getElementById('message').textContent = 'Error fetching API';
    console.error(err);
  });
