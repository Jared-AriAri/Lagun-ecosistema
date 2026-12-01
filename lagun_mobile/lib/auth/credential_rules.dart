const maxEmailLength = 254;
const minNewPasswordLength = 8;
const maxPasswordLength = 128;

final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

bool isValidEmail(String email) =>
    email.length <= maxEmailLength && _emailPattern.hasMatch(email);
