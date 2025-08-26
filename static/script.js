let recognition;
let currentQuestions = [];
let currentQuestionIndex = 0;
let currentMode = 'chat';
let isInterviewStarted = false;
let isPracticeStarted = false;
let userPreferredQuestionCount = 0;
let cvQuestions = [];
let cvAnswers = [];
let cvQuestionCount = 0;
let cvSummary = '';

document.addEventListener('DOMContentLoaded', function() {
    const sidebarItems = document.querySelectorAll('.sidebar ul li');
    const sendButton = document.getElementById('send-button');
    const startSpeakingButton = document.getElementById('start-speaking');
    const stopSpeakingButton = document.getElementById('stop-speaking');
    const userInput = document.getElementById('user-input');
    const cvFileInput = document.getElementById('cv-file');

    sidebarItems.forEach(item => {
        item.addEventListener('click', function() {
            sidebarItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            switchMode(this.dataset.mode);
        });
    });

    sendButton.addEventListener('click', handleUserInput);
    startSpeakingButton.addEventListener('click', startSpeechRecognition);
    stopSpeakingButton.addEventListener('click', stopSpeechRecognition);
    userInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleUserInput();
        }
    });

    cvFileInput.addEventListener('change', handleCVUpload);

    setupSpeechRecognition();

    switchMode('chat');
});

function switchMode(mode) {
    currentMode = mode;
    isInterviewStarted = false;
    isPracticeStarted = false;
    currentQuestions = [];
    currentQuestionIndex = 0;
    
    const chatWindow = document.getElementById('chat-window');
    chatWindow.innerHTML = '';

    document.getElementById('start-speaking').style.display = 'none';
    document.getElementById('stop-speaking').style.display = 'none';
    document.getElementById('cv-mode-section').style.display = 'none';

    switch(mode) {
        case 'chat':
            displayMessage("Let's begin your interview preparation. Please enter your target job role or industry to start.", 'ai-message');
            break;
        case 'cv':
            displayMessage("We're ready to tailor your interview experience. Please upload your Resume/CV to proceed.", 'ai-message');
            document.getElementById('cv-mode-section').style.display = 'block';
            break;
        case 'practice':
            displayMessage("Lets begin your verbal interview preparation. Please enter your domain/profession to begin.", 'ai-message');
            break;
    }
}

function handleUserInput() {
    const userInput = document.getElementById('user-input').value.trim();
    if (userInput) {
        if (currentMode === 'practice') {
            handlePracticeMode(userInput);
        } else if (currentMode === 'chat') {
            handleChatMode(userInput);
        } else if (currentMode === 'cv') {
            handleCVMode(userInput);
        } else {
        }
        document.getElementById('user-input').value = '';
    }
}

function handleChatMode(input) {
    if (!isInterviewStarted) {
        displayMessage(input, 'user-message');
        startInterview(input);
    } else if (window.waitingForQuestionCount) {
        handleQuestionCountInput(input);
    } else {
        submitAnswer(input);
    }
}

function handlePracticeMode(input) {
    console.log("Handling practice mode input:", input);
    
    if (!isInterviewStarted) {
        console.log("Starting interview with domain:", input);
        displayMessage(input, 'user-message');
        startInterview(input);
    } else if (!isPracticeStarted && input.toLowerCase() === 'yes') {
        console.log("Starting practice interview");
        displayMessage(input, 'user-message');
        isPracticeStarted = true;
        askForQuestionCount();
    } else if (window.waitingForQuestionCount) {
        handleQuestionCountInput(input);
    } else if (isPracticeStarted) {
        console.log("Submitting answer:", input);
        submitAnswer(input);
    } else {
        displayMessage(input, 'user-message');
        displayMessage("Please type 'yes' when you're ready to start the verbal interview.", 'ai-message');
    }
}

// START CV

let cvInterviewState = 'initial'; // Can be 'initial', 'ready', 'counting', 'interviewing', 'completed'

function handleCVMode(input) {
    document.body.classList.add('cv-mode-active');
    displayMessage(input, 'user-message');
    
    switch(cvInterviewState) {
        case 'initial':
            if (input.toLowerCase() === 'yes') {
                cvInterviewState = 'counting';
                askForCVQuestionCount();
            } else {
                displayMessage("Okay. When you're ready to start the interview, just type 'yes'.", 'ai-message');
            }
            break;
        
        case 'counting':
            handleCVQuestionCountInput(input);
            break;
        
        case 'ready':
            if (input.toLowerCase() === 'yes') {
                cvInterviewState = 'interviewing';
                generateCVQuestions();
            } else {
                displayMessage("Okay. When you're ready to start the interview, just type 'yes'.", 'ai-message');
            }
            break;
        
        case 'interviewing':
            submitCVAnswer(input);
            break;
        
        case 'completed':
            displayMessage("The interview is already completed. Please choose another mode if you'd like to start a new interview.", 'ai-message');
            break;
    }
}

function askForCVQuestionCount() {
    displayMessage("How many questions would you like to answer in this interview? (Enter a number between 1 and 10)", 'ai-message');
    window.waitingForCVQuestionCount = true;
}

function handleCVQuestionCountInput(input) {
    const count = parseInt(input);
    if (isNaN(count) || count < 1 || count > 10) {
        displayMessage("Please enter a valid number between 1 and 10.", 'ai-message');
    } else {
        cvQuestionCount = count;
        cvInterviewState = 'ready';
        displayMessage(`Great! You've chosen to answer ${count} questions. Type 'yes' when you're ready to begin the interview.`, 'ai-message');
    }
}

function startCVInterview() {
    if (cvQuestions.length === 0) {
        generateCVQuestions();
    } else {
        askNextCVQuestion();
    }
}

function handleCVUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const formData = new FormData();
        formData.append('file', file);

        fetch('/upload_cv', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                displayMessage(data.error, 'ai-message');
            } else {
                displayMessage(data.message, 'ai-message');
                cvSummary = data.analysis.summary;
                cvInterviewState = 'initial';
                displayMessage("Would you like to start the interview? (Yes/No)", 'ai-message');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            displayMessage("An error occurred while uploading the CV. Please try again.", 'ai-message');
        });
    }
}

function generateCVQuestions() {
    fetch('/generate_cv_questions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ num_questions: cvQuestionCount }),
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            displayMessage(data.error, 'ai-message');
            cvInterviewState = 'initial';
        } else {
            cvQuestions = data.questions;
            displayMessage("Great! Let's begin the interview.", 'ai-message');
            currentQuestionIndex = 0;
            askNextCVQuestion();
        }
    })
    .catch(error => {
        console.error('Error:', error);
        displayMessage("An error occurred while generating questions. Please try again.", 'ai-message');
        cvInterviewState = 'initial';
    });
}

function askNextCVQuestion() {
    if (currentQuestionIndex < cvQuestionCount && currentQuestionIndex < cvQuestions.length) {
        const question = cvQuestions[currentQuestionIndex];
        displayMessage(question, 'ai-message');
    } else {
        endCVInterview();
    }
}

function submitCVAnswer(answer) {
    cvAnswers.push(answer);
    currentQuestionIndex++;
    if (currentQuestionIndex < cvQuestionCount && currentQuestionIndex < cvQuestions.length) {
        askNextCVQuestion();
    } else {
        endCVInterview();
    }
}

function endCVInterview() {
    cvInterviewState = 'completed';
    displayMessage("Scroll down for feedback...", 'ai-message');
    document.body.classList.remove('cv-mode-active');
    generateCVFeedback();
}

function generateCVFeedback() {
    fetch('/generate_cv_feedback', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            questions: cvQuestions,
            answers: cvAnswers
        }),
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            displayMessage(data.error, 'ai-message');
        } else {
            renderFinalFeedbackReport(data.feedback);   
            generateCVExpectedAnswers();
        }
    })
    .catch(error => {
        console.error('Error:', error);
        displayMessage("An error occurred while generating feedback. Please try again.", 'ai-message');
    });
}

function generateCVExpectedAnswers() {
    fetch('/generate_cv_expected_answers', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            questions: cvQuestions,
            answers: cvAnswers
        }),
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            console.error("Expected answer error:", data.error);
            displayMessage(data.error, 'ai-message');
        } else {
            console.log("CV expected answer analysis received.");
            renderExpectedAnswersReport(data.expected_answers);
        }
    })
    .catch(error => {
        console.error("Error fetching expected answers:", error);
        displayMessage("An error occurred while generating expected answers. Please try again.", 'ai-message');
    });
}

// END OF CV

function startInterview(domain) {
    userAnswers = []; 
    fetch('/start_interview', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ domain: domain }),
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            displayMessage(data.error, 'ai-message');
        } else {
            currentQuestions = data.questions;
            isInterviewStarted = true;
            if (currentMode === 'chat') {
                displayMessage(`Great! Let's start the interview for ${domain}.`, 'ai-message');
                askForQuestionCount();
            } else if (currentMode === 'practice') {
                displayMessage(`Domain submitted: ${domain}. Type 'yes' when you're ready to begin the verbal interview.`, 'ai-message');
            }
        }
    })
    .catch(error => {
        console.error('Error:', error);
        displayMessage("An error occurred while starting the interview. Please try again.", 'ai-message');
    });
}

function startPracticeInterview() {
    console.log("Inside startPracticeInterview");
    isPracticeStarted = true;
    currentQuestionIndex = 0;
    askNextQuestion();
}

function askForQuestionCount() {
    displayMessage("How many questions would you like to answer in this interview? (Enter a number between 1 and 10)", 'ai-message');
    window.waitingForQuestionCount = true;
}

function handleQuestionCountInput(input) {
    displayMessage(input, 'user-message');
    const count = parseInt(input);
    if (isNaN(count) || count < 1 || count > 10) {
        displayMessage("Please enter a valid number between 1 and 10.", 'ai-message');
    } else {
        userPreferredQuestionCount = count;
        window.waitingForQuestionCount = false;
        displayMessage(`You've chosen to answer ${count} questions. Let's begin!`, 'ai-message');
        currentQuestionIndex = 0;
        askNextQuestion();
    }
}

function askNextQuestion() {
    console.log("Asking next question, index:", currentQuestionIndex);
    if (currentQuestionIndex < userPreferredQuestionCount && currentQuestionIndex < currentQuestions.length) {
        const question = currentQuestions[currentQuestionIndex];
        displayMessage(question, 'ai-message');
        if (currentMode === 'practice') {
            const utterance = new SpeechSynthesisUtterance(question);
            utterance.onend = function() {
                setTimeout(startSpeechRecognition, 500);
            };
            window.speechSynthesis.speak(utterance);
        }
    } else {
        endInterview();
    }
}

function endInterview() {
    let completionMessage = currentMode === 'practice'
        ? "Thank you for completing the practice interview."
        : "Thank you for completing the interview.";
    
    if (currentMode === 'practice') {
        speakText(completionMessage);
    }
    
    displayMessage(completionMessage, 'ai-message');
    
    setTimeout(() => {
        displayMessage("Scroll down for feedback...", 'ai-message');
        generateFinalFeedback();
    }, 2000);
}

function speakText(text) {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
}

function setupSpeechRecognition() {
    if ('webkitSpeechRecognition' in window) {
        recognition = new webkitSpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        
        recognition.onresult = function(event) {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    document.getElementById('user-input').value += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }
            document.getElementById('user-input').placeholder = interimTranscript;
        };

        recognition.onstart = function() {
            document.getElementById('listening-animation').style.display = 'inline-block';
        };

        recognition.onend = function() {
            document.getElementById('listening-animation').style.display = 'none';
        };
    } else {
        console.log('Speech recognition not supported');
    }
}

function startSpeechRecognition() {
    if (recognition) {
        recognition.start();
        document.getElementById('start-speaking').style.display = 'none';
        document.getElementById('stop-speaking').style.display = 'inline-block';
    }
}

function stopSpeechRecognition() {
    if (recognition) {
        recognition.stop();
        document.getElementById('start-speaking').style.display = 'inline-block';
        document.getElementById('stop-speaking').style.display = 'none';
        handleUserInput(); 
    }
}

let userAnswers = [];

function submitAnswer(answer) {
    console.log("Submitting answer:", answer);
    displayMessage(answer, 'user-message');
    
    userAnswers.push(answer);
    currentQuestionIndex++;
    
    if (currentQuestionIndex >= userPreferredQuestionCount || currentQuestionIndex >= currentQuestions.length) {
        isInterviewStarted = false;
        isPracticeStarted = false;
        setTimeout(endInterview, 1500);
    } else {
        if (currentMode === 'practice') {
            setTimeout(askNextQuestion, 1000);
        } else if (currentMode === 'chat') {
            askNextQuestion();
        }
    }
}

function generateFinalFeedback() {
    const answeredQuestions = currentQuestions.slice(0, userPreferredQuestionCount);
    
    console.log("Current mode:", currentMode);
    console.log("Questions:", answeredQuestions);
    console.log("Answers:", userAnswers);

    fetch('/generate_feedback', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
            mode: currentMode,
            questions: answeredQuestions,
            answers: userAnswers
        }),
    })
    .then(response => {
        console.log("Response status:", response.status);
        return response.json();
    })
    .then(data => {
        console.log("Response data:", data);
        if (data.error) {
            displayMessage("An error occurred while generating feedback. Please try again.", 'ai-message');
        } else {
            renderFinalFeedbackReport(data.feedback);
            console.log("Generating expected answers");
            generateExpectedAnswers(answeredQuestions, userAnswers);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        displayMessage("An error occurred while generating feedback. Please try again.", 'ai-message');
    });
}

function generateExpectedAnswers(questions, answers) {

    console.log("In expected answers function");
    console.log("Answers:", userAnswers);

    
    fetch('/generate_expected_answers', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            mode: currentMode,
            questions: questions,
            answers: answers
        }),
    })  
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            console.error("Expected answer error:", data.error);
        } else {
            console.log("Rendering report");
            renderExpectedAnswersReport(data.expected_answers);
            userAnswers = [];
        }
    })
    .catch(error => {
        console.error("Error fetching expected answers:", error);
    });
}

function renderFinalFeedbackReport(rawText) {

    console.log("In rendering final feedback report");

    const container = document.getElementById('final-feedback-report');
    container.innerHTML = ''; 

    const headingEl = document.createElement('h2');
    headingEl.textContent = "Overall Feedback";
    headingEl.style.marginBottom = "24px";
    headingEl.style.fontSize = "24px";
    headingEl.style.color = "#333";
    container.appendChild(headingEl);

    const sections = rawText.split(/(OVERALL PERFORMANCE|STRENGTHS DEMONSTRATED|AREAS FOR IMPROVEMENT|SPECIFIC ADVICE FOR FUTURE INTERVIEWS)/g);

    for (let i = 1; i < sections.length; i += 2) {
        const title = sections[i].trim();
        const content = sections[i + 1] ? sections[i + 1].trim() : '';

        const card = document.createElement('div');
        card.className = 'report-card';

        const heading = document.createElement('h3');
        heading.textContent = title;

        const paragraph = document.createElement('p');
        paragraph.textContent = content;

        card.appendChild(heading);
        card.appendChild(paragraph);
        container.appendChild(card);
    }

    container.style.display = "block";
    document.body.style.overflow = "auto";
    document.documentElement.style.overflow = "auto";
}

function renderExpectedAnswersReport(rawText) {
    console.log("In rendering report function");
    console.log("RAW TEXT:\n", rawText);

    const container = document.getElementById('expected-answers-report');
    container.innerHTML = ''; 

    const headingEl = document.createElement('h2');
    headingEl.textContent = "Performance Insights";
    headingEl.style.marginBottom = "24px";
    headingEl.style.fontSize = "24px";
    headingEl.style.color = "#333";
    container.appendChild(headingEl);

    const sections = rawText.split(/Q:\s+/).filter(Boolean); 
    console.log("SPLIT SECTIONS:", sections);

    sections.forEach((section, index) => {
        const [question, ...answerLines] = section.split('\n');

        const points = answerLines
            .filter(line => line.trim().startsWith('-'))
            .map(line => line.replace(/^-/, '').trim());

        const questionEl = document.createElement('h3');
        questionEl.textContent = question;

        const ul = document.createElement('ul');
        points.forEach(point => {
            const li = document.createElement('li');
            li.textContent = point;
            ul.appendChild(li);
        });

        const reportCard = document.createElement('div');
        reportCard.className = 'report-card';
        reportCard.appendChild(questionEl);
        reportCard.appendChild(ul);

        container.appendChild(reportCard);
    });

    const report = document.getElementById("expected-answers-report");
    report.style.display = "block";

    document.body.style.overflow = "auto";
    document.documentElement.style.overflow = "auto";

    console.log("Exitting render report");
}

function displayMessage(message, className) {
    const chatWindow = document.getElementById('chat-window');
    const messageElement = document.createElement('div');
    messageElement.className = 'message ' + className;
    messageElement.innerText = message;
    chatWindow.appendChild(messageElement);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

document.addEventListener("DOMContentLoaded", () => {
    const modeButtons = document.querySelectorAll("ul li");
    const body = document.body;
  
    modeButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const mode = button.getAttribute("data-mode");
  
        if (mode === "cv") {
          body.classList.add("cv-mode-active");
        } else {
          body.classList.remove("cv-mode-active");
        }

        modeButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");
      });
    });
  });

  window.addEventListener("load", function() {
    var finalFeedbackReport = document.getElementById("final-feedback-report");
    var expectedAnswersReport = document.getElementById("expected-answers-report");

    var finalFeedbackHeight = finalFeedbackReport.offsetHeight;

    expectedAnswersReport.style.marginTop = finalFeedbackHeight + "px";
});