import React from 'react';
import {createRoot} from 'react-dom/client';
import EntryForm from './EntryForm.jsx';

let qsSchema = window.qsSchema;
let questions = window.questions;
let datasetContext = window.datasetContext;
let answers = window.formData;
let isReview = window.isReview;
let canReview = window.canReview || false;
let submissionDiscussionURL = window.submissionDiscussionURL;

const container = document.getElementById('entry_form');
const root = createRoot(container);
root.render(<EntryForm questions={questions}
                qsSchema={qsSchema}
                context={datasetContext}
                answers={answers}
                place={answers.place}
                dataset={answers.dataset}
                isReview={isReview}
                canReview={canReview}
                submissionDiscussionURL={submissionDiscussionURL} />);
