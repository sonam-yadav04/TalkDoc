// detectSensitiveData(text);
// redactSensitiveData(text);


const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const text = "Email: sonam@example.com, support@test.in";

const matches = text.match(emailRegex);

console.log(matches);
