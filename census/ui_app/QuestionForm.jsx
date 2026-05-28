import React from 'react';
import _ from 'lodash';
import * as fields from './QuestionFields.jsx';

class QuestionForm extends React.Component {
  constructor(props) {
    super(props);
    this.onFieldChange = this.onFieldChange.bind(this);
    this.onCommentChange = this.onCommentChange.bind(this);
    this.questionRefs = {};
    this.isValid = true;

    let questionValues = props.questions.map(q => {
      let answer = _.find(props.answers, {id: q.id});
      if (answer === undefined) answer = '{}';
      return {
        id: q.id,
        value: _.get(answer, 'value', ''),
        commentValue: _.get(answer, 'commentValue', ''),
        currentValue: _.get(q, 'currentValue', '')
      };
    });
    this.state = {
      questionState: questionValues
    };
  }

  onFieldChange(field, value) {
    let newQuestionsState = _.map(this.state.questionState, qState => {
      if (qState.id === field.props.id) qState.value = value;
      return qState;
    });
    this.setState({questionState: newQuestionsState});
  }

  onCommentChange(field, value) {
    let newQuestionsState = _.map(this.state.questionState, qState => {
      if (qState.id === field.props.id) qState.commentValue = value;
      return qState;
    });
    this.setState({questionState: newQuestionsState});
  }

  getSchemaForId(id) {
    return _.find(this.props.qsSchema, qSchema => qSchema.id === id);
  }

  canAssignProperties(currentProviderState, dependency) {
    let canAssign = false;
    if (_.has(dependency, 'value') &&
        currentProviderState.value === dependency.value) {
      canAssign = true;
    }
    if (_.has(dependency, 'isNotEmpty') &&
        dependency.isNotEmpty === !_.isEmpty(currentProviderState.value)) {
      canAssign = true;
    }
    return canAssign;
  }

  getVisiblePropsForId(id) {
    let schema = this.getSchemaForId(id);
    if (schema === undefined) return {};

    let visProps = _.cloneDeep(schema.defaultProperties);

    _.each(schema.ifProvider, dependency => {
      let currentProviderState =
        _.find(this.state.questionState,
               qState => qState.id === dependency.providerId);

      if (!currentProviderState) return;

      let providerVisProps =
        this.getVisiblePropsForId(dependency.providerId);

      if (this.canAssignProperties(currentProviderState, dependency) &&
          providerVisProps.enabled &&
          providerVisProps.visible) {
        _.assign(visProps, dependency.properties);
      }
    });
    return visProps;
  }

  getValueForId(id, key) {
    return _.result(_.find(this.props.questions, q => q.id === id), key);
  }

  getLabelForId(id) {
    let schema = this.getSchemaForId(id);
    if (schema === undefined) return;
    return String(this.props.labelPrefix || '') + String(schema.position) + '.';
  }

  getPositionForId(id) {
    let schema = this.getSchemaForId(id);
    if (schema === undefined) return;
    return schema.position;
  }

  validate() {
    this.isValid = true;
    Object.keys(this.questionRefs).forEach(key => {
      const child = this.questionRefs[key];
      if (child && child.validate && !child.validate(child.props.value)) {
        this.isValid = false;
      }
    });
    return this.isValid;
  }

  render() {
    let questionNodes = this.state.questionState.map(q => {
      if (this.getSchemaForId(q.id) === undefined) {
        console.warn('No schema defined for Question with id: ' + q.id);
      }
      const typesToComponent = {
        yesno: fields.QuestionFieldYesNo,
        text: fields.QuestionFieldText,
        likert: fields.QuestionFieldLikert,
        source: fields.QuestionFieldSource,
        multiple: fields.QuestionFieldMultipleChoice
      };
      const type = this.getValueForId(q.id, 'type');
      let ComponentClass = typesToComponent.yesno;
      if (_.has(typesToComponent, type)) {
        ComponentClass = typesToComponent[type];
      }
      return (
        <ComponentClass ref={el => { this.questionRefs[q.id] = el; }}
                        key={q.id}
                        id={q.id}
                        visibleProps={this.getVisiblePropsForId(q.id)}
                        value={q.value}
                        commentValue={q.commentValue}
                        currentValue={q.currentValue}
                        onChange={this.onFieldChange}
                        onCommentChange={this.onCommentChange}
                        label={this.getLabelForId(q.id)}
                        position={this.getPositionForId(q.id)}
                        instructions={
                          this.getValueForId(q.id, 'description')
                        }
                        placeholder={
                          this.getValueForId(q.id, 'placeholder')
                        }
                        config={
                          this.getValueForId(q.id, 'config')
                        }
                        context={this.props.context}
                        readonly={this.props.readonly || false}>
          {this.getValueForId(q.id, 'text')}
        </ComponentClass>
      );
    });
    questionNodes = _.sortBy(questionNodes, q => q.props.position);
    return (
      <div className="questionList">
        {questionNodes}
      </div>
    );
  }
}

export default QuestionForm;
