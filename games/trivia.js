const QUESTIONS = [
  {
    prompt: 'Which planet is known as the Red Planet?',
    choices: ['Venus', 'Mars', 'Jupiter', 'Mercury'],
    answer: 1
  },
  {
    prompt: 'How many sides does a hexagon have?',
    choices: ['Five', 'Six', 'Seven', 'Eight'],
    answer: 1
  },
  {
    prompt: 'What is the largest ocean on Earth?',
    choices: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Pacific Ocean'],
    answer: 3
  },
  {
    prompt: 'Which animal is the fastest on land?',
    choices: ['Cheetah', 'Lion', 'Horse', 'Greyhound'],
    answer: 0
  },
  {
    prompt: 'What do bees collect from flowers to make honey?',
    choices: ['Sap', 'Nectar', 'Dew', 'Pollen only'],
    answer: 1
  },
  {
    prompt: 'How many colors are traditionally named in a rainbow?',
    choices: ['Five', 'Six', 'Seven', 'Eight'],
    answer: 2
  },
  {
    prompt: 'Which of these is a mammal that can fly?',
    choices: ['Penguin', 'Bat', 'Ostrich', 'Butterfly'],
    answer: 1
  },
  {
    prompt: 'What is the main ingredient in guacamole?',
    choices: ['Cucumber', 'Peas', 'Avocado', 'Zucchini'],
    answer: 2
  }
];

function getRandomQuestion(random = Math.random) {
  return QUESTIONS[Math.floor(random() * QUESTIONS.length)];
}

function isCorrectAnswer(question, answerIndex) {
  return Number.isInteger(answerIndex) && question.answer === answerIndex;
}

module.exports = { QUESTIONS, getRandomQuestion, isCorrectAnswer };
