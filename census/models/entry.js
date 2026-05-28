'use strict';

var _ = require('lodash');

module.exports = function(sequelize, DataTypes) {
  var Entry = sequelize.define('Entry', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
      comment: 'Unique identifier for this entry.'
    },
    site: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Site this entry belongs to. Composite key with id.'
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'The census year for this entry.'
    },
    place: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Place this entry belongs to.'
    },
    dataset: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Dataset this entry belongs to.'
    },
    answers: {
      type: DataTypes.JSONB,
      allowNull: false,
      comment: 'A collection of answers for the main questions.'
    },
    aboutYouAnswers: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'A collection of answers for the About You section.'
    },
    submissionNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'A text description from the submitter providing context for this entry.'
    },
    reviewed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'A flag that indicates whether or not this entry has been reviewed.'
    },
    reviewResult: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'A flag that indicates whether or not this entry has been reviewed.'
    },
    reviewComments: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Any review-specific comments added by the reviewer.'
    },
    details: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'A text description, possibly edited by the reviewer, providing context for this entry.'
    },
    isCurrent: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'A flag to indicate if this is the current entry for this year/place/dataset.'
    }
  }, {
    tableName: 'entry',
    indexes: [
      {
        fields: ['site']
      }
    ]
  });

  Entry.prototype.getAnswerKeyValueForId = function(answerId, key) {
    return _.result(_.find(this.answers, {id: answerId}), key);
  };

  Entry.prototype.getSimpleAnswersForQuestions = function(questions) {
    let answers = _.map(questions, q => {
      const answer = this.getAnswerValueForQuestion(q);
      return {
        id: q.id,
        value: answer,
        pass: q.pass(answer),
        commentValue: this.getAnswerKeyValueForId(q.id, 'commentValue')
      };
    });
    return answers;
  };

  Entry.prototype.getAnswerValueForQuestion = function(q) {
    let answer = this.getAnswerKeyValueForId(q.id, 'value');
    if (q.type === 'multiple') {
      answer = _.filter(answer, option => option.checked);
      answer = _.map(answer, option => option.description);
    }
    return answer;
  };

  Entry.prototype.isOpenForQuestions = function(questions) {
    let openQuestions = _.filter(questions, q => q.openquestion);
    if (openQuestions.length === 0)
      return false;
    return _.every(openQuestions, q => q.pass(this.getAnswerValueForQuestion(q)));
  };

  Entry.prototype.scoreForQuestions = function(questions) {
    var scores = [];
    _.each(questions, q => {
      let answer = this.getAnswerValueForQuestion(q);
      scores.push(q.scoreForAnswer(answer));
    });
    return _.sum(scores);
  };

  Entry.associate = function(models) {
    Entry.belongsTo(models.User, {
      as: 'Submitter',
      foreignKey: 'submitterId',
      allowNull: false
    });
    Entry.belongsTo(models.User, {
      as: 'Reviewer',
      foreignKey: 'reviewerId',
      allowNull: false
    });
  };

  return Entry;
};
