import React from 'react';
import _ from 'lodash';
import * as helpers from './HelperFields.jsx';
import validators from './validators.js';

const baseQuestionField = QuestionField => {
  class BaseQuestionField extends React.Component {
    constructor(props) {
      super(props);
      this.isValid = true;
      this.validationRules = props.validationRules || [];
      if (_.has(props, 'config.validation')) {
        this.validationRules = _.union(this.validationRules,
                                       props.config.validation);
      }
      this.state = {
        validationErrors: []
      };
      this.validate = this.validate.bind(this);
    }

    validate(value) {
      if (value || (this.props.visibleProps.enabled &&
                    this.props.visibleProps.visible &&
                    this.props.visibleProps.required)) {
        let validationRules = _.clone(this.validationRules);
        if (this.props.visibleProps.required) {
          validationRules.push('required');
        }
        let validationErrors = [];
        this.isValid = true;
        _.each(validationRules, ruleName => {
          if (_.has(validators, ruleName) &&
              !validators[ruleName].rule(value)) {
            validationErrors.push(validators[ruleName].message);
            this.isValid = false;
          }
        });
        this.setState({validationErrors: validationErrors});
      }
      return this.isValid;
    }

    _isSub() {
      return (this.props.position % 1 !== 0);
    }

    getClassValues() {
      let classValue = '';
      if (!this.props.visibleProps.enabled) classValue += 'disabled ';
      if (!this.props.visibleProps.visible) classValue += 'hide ';
      if (this.props.visibleProps.required) classValue += 'required ';
      if (this.props.position === 1) classValue += 'first ';
      if (this._isSub()) classValue += 'sub ';
      return _.trim(classValue);
    }

    render() {
      return <QuestionField getClassValues={this.getClassValues.bind(this)}
                            validate={this.validate}
                            validationErrors={this.state.validationErrors}
                            {...this.props}
                            {...this.state} />;
    }
  }
  return BaseQuestionField;
};

class QuestionFieldTextInner extends React.Component {
  constructor(props) {
    super(props);
    this.handler = this.handler.bind(this);
  }

  handler(e) {
    this.props.validate(e.target.value);
    this.props.onChange(this, e.target.value);
  }

  render() {
    let readOnlyOpts = {};
    if (this.props.readonly) readOnlyOpts.readOnly = 'readonly';
    return (<div className={'text question ' + this.props.getClassValues()}>
      <div className="main">
        <div>
          <helpers.QuestionInstructions instructionText={this.props.instructions}
                                        id={this.props.id} />
          <helpers.QuestionHeader label={this.props.label}>
            {this.props.children.toString()}
          </helpers.QuestionHeader>
          <helpers.QuestionErrors errors={this.props.validationErrors} />
        </div>
        <div>
          <helpers.CurrentEntry currentValue={this.props.currentValue} />
          <div className="answer-wrapper">
            <div className="answer">
              <input type="text"
                     value={this.props.value}
                     name={this.props.id}
                     onChange={this.handler}
                     disabled={!this.props.visibleProps.enabled}
                     {...readOnlyOpts} />
            </div>
          </div>
        </div>
      </div>
      <helpers.QuestionComments id={this.props.id}
                                placeholder={this.props.placeholder}
                                commentValue={this.props.commentValue}
                                onCommentChange={this.props.onCommentChange}
                                disabled={!this.props.visibleProps.enabled}
                                readonly={this.props.readonly} />
    </div>);
  }
}
let QuestionFieldText = baseQuestionField(QuestionFieldTextInner);

class QuestionFieldYesNoInner extends React.Component {
  constructor(props) {
    super(props);
    this.handler = this.handler.bind(this);
  }

  handler(e) {
    if (!this.props.readonly) {
      this.props.validate(e.target.value);
      this.props.onChange(this, e.target.value);
    }
  }

  render() {
    let readOnlyOpts = {};
    if (this.props.readonly) readOnlyOpts.readOnly = 'readonly';
    return (<div className={'yes-no question ' + this.props.getClassValues()}>
      <div className="main">
        <div>
          <helpers.QuestionInstructions instructionText={this.props.instructions}
                                        id={this.props.id} />
          <helpers.QuestionHeader label={this.props.label}>
            {this.props.children.toString()}
          </helpers.QuestionHeader>
          <helpers.QuestionErrors errors={this.props.validationErrors} />
        </div>
        <div>
          <helpers.CurrentEntry currentValue={this.props.currentValue} />
          <div className="answer-wrapper">
            <div className="answer">
              <input type="radio"
                     name={this.props.id}
                     id={this.props.id + '1'}
                     value="No"
                     checked={(this.props.value === 'No')}
                     disabled={!this.props.visibleProps.enabled}
                     onChange={this.handler}
                     {...readOnlyOpts} />
              <label htmlFor={this.props.id + '1'}>
                <span>No</span>
              </label>
              <input type="radio"
                     name={this.props.id}
                     id={this.props.id + '2'}
                     value="Yes"
                     checked={(this.props.value === 'Yes')}
                     disabled={!this.props.visibleProps.enabled}
                     onChange={this.handler}
                     {...readOnlyOpts} />
              <label htmlFor={this.props.id + '2'}>
                <span>Si</span>
              </label>
            </div>
          </div>
        </div>
      </div>
      <helpers.QuestionComments id={this.props.id}
                                placeholder={this.props.placeholder}
                                commentValue={this.props.commentValue}
                                onCommentChange={this.props.onCommentChange}
                                disabled={!this.props.visibleProps.enabled}
                                readonly={this.props.readonly} />
    </div>);
  }
}
let QuestionFieldYesNo = baseQuestionField(QuestionFieldYesNoInner);

const QuestionFieldLikertOption = props => {
  let readOnlyOpts = {};
  if (props.readonly) readOnlyOpts.readOnly = 'readonly';
  return (
    <span>
      <input type="radio"
             name={props.id}
             id={props.id + props.value}
             value={props.value}
             onChange={props.handler}
             checked={props.checked}
             disabled={props.disabled}
             {...readOnlyOpts} />
      <label htmlFor={props.id + props.value}>
        <span>{props.value}</span> <em className="description">{props.description}</em>
      </label>
    </span>
  );
};

class QuestionFieldLikertInner extends React.Component {
  constructor(props) {
    super(props);
    this.handler = this.handler.bind(this);
  }

  handler(e) {
    if (!this.props.readonly) {
      this.props.validate(e.target.value);
      this.props.onChange(this, e.target.value);
    }
  }

  render() {
    let options = _.get(this.props.config, 'options', []);
    let scaleOptionNodes = _.map(options, option => {
      return <QuestionFieldLikertOption id={this.props.id}
                                        value={option.value}
                                        description={option.description}
                                        key={this.props.id + option.value}
                                        handler={this.handler}
                                        checked={this.props.value === option.value}
                                        disabled={!this.props.visibleProps.enabled}
                                        readonly={this.props.readonly} />;
    });
    return (<div className={'scale question ' + this.props.getClassValues()}>
      <div className="main">
        <div>
          <helpers.QuestionInstructions instructionText={this.props.instructions}
                                        id={this.props.id} />
          <helpers.QuestionHeader label={this.props.label}>
            {this.props.children.toString()}
          </helpers.QuestionHeader>
          <helpers.QuestionErrors errors={this.props.validationErrors} />
        </div>
        <div>
          <helpers.CurrentEntry currentValue={this.props.currentValue} />
          <div className="answer-wrapper">
            <div className="answer">
              {scaleOptionNodes}
            </div>
          </div>
        </div>
      </div>
      <helpers.QuestionComments id={this.props.id}
                                placeholder={this.props.placeholder}
                                commentValue={this.props.commentValue}
                                onCommentChange={this.props.onCommentChange}
                                disabled={!this.props.visibleProps.enabled}
                                readonly={this.props.readonly} />
    </div>);
  }
}
let QuestionFieldLikert = baseQuestionField(QuestionFieldLikertInner);

const QuestionFieldSourceLine = props => {
  let commonOpts = {
    onChange: props.onChange,
    disabled: props.disabled
  };
  if (props.readonly) commonOpts.readOnly = 'readonly';
  return (
    <ul>
      <li>
        <label htmlFor={props.id + '_url'}>URL de origen</label>
        <input id={props.id + '_url'}
               name={props.id + '_url'}
               type="url"
               data-key={'urlValue'}
               placeholder="http://"
               value={props.urlValue}
               {...commonOpts} />
      </li>
      <li>
        <label htmlFor={props.id + '_desc'}>Descripcion del origen</label>
        <input id={props.id + '_desc'}
               name={props.id + '_desc'}
               type="text"
               data-key={'descValue'}
               value={props.descValue}
               {...commonOpts} />
      </li>
    </ul>
  );
};

class QuestionFieldSourceInner extends React.Component {
  constructor(props) {
    super(props);
    this.emptySource = {urlValue: '', descValue: ''};
    this.currentValue = _.filter(props.currentValue, val =>
      (val.urlValue || val.descValue));
    this.currentValue = _.map(this.currentValue, (val, i) =>
      <ul key={i}><li>{val.urlValue}</li><li>{val.descValue}</li></ul>);
  }

  _getSourceValues() {
    let sourceValues =
      (_.isArray(this.props.value)) ? _.clone(this.props.value) : [];
    if (!_.isEqual(_.last(sourceValues), this.emptySource))
      sourceValues.push(_.clone(this.emptySource));
    return sourceValues;
  }

  handler(i, e) {
    let newSourceValues = this._getSourceValues();
    newSourceValues[i] = _.assign(newSourceValues[i],
                                  {[e.target.dataset.key]: e.target.value});
    newSourceValues = _.reject(newSourceValues, this.emptySource);
    this.props.validate(newSourceValues);
    this.props.onChange(this, newSourceValues);
  }

  render() {
    let sourceLines = [];
    let sourceValues = this._getSourceValues();
    for (var i = 0; i < sourceValues.length; i++) {
      let sourceValue = sourceValues[i];
      let node = <QuestionFieldSourceLine key={this.props.id + i}
                                          id={this.props.id + i}
                                          urlValue={sourceValue.urlValue}
                                          descValue={sourceValue.descValue}
                                          onChange={this.handler.bind(this, i)}
                                          disabled={!this.props.visibleProps.enabled}
                                          readonly={this.props.readonly} />;
      sourceLines.push(node);
    }
    return (<div className={'source question ' + this.props.getClassValues()}>
      <div className="main">
        <div>
          <helpers.QuestionInstructions instructionText={this.props.instructions}
                                        id={this.props.id} />
          <helpers.QuestionHeader label={this.props.label}>
            {this.props.children.toString()}
          </helpers.QuestionHeader>
          <helpers.QuestionErrors errors={this.props.validationErrors} />
        </div>
        <div>
          <helpers.CurrentEntry currentValue={this.currentValue} />
          <div className="answer-wrapper">
            <div className="answer">
              {sourceLines}
            </div>
          </div>
        </div>
      </div>
      <helpers.QuestionComments id={this.props.id}
                        placeholder={this.props.placeholder}
                        commentValue={this.props.commentValue}
                        onCommentChange={this.props.onCommentChange}
                        disabled={!this.props.visibleProps.enabled}
                        readonly={this.props.readonly} />
    </div>);
  }
}
let QuestionFieldSource = baseQuestionField(QuestionFieldSourceInner);

const QuestionFieldMultipleChoiceOption = props => {
  let readOnlyOpts = {};
  if (props.readonly) readOnlyOpts.readOnly = 'readonly';
  return (
    <li>
      <input type="checkbox"
             name={props.id}
             id={props.id}
             value="1"
             checked={props.checked}
             onChange={props.handler}
             disabled={props.disabled}
             {...readOnlyOpts} />
      <label htmlFor={props.id}>
        <span className="letter">{props.label}</span> <span className="description">{props.children.toString()}</span>
      </label>
    </li>
  );
};

const QuestionFieldMultipleChoiceOther = props => {
  if (props.includeOther) {
    let readOnlyOpts = {};
    if (props.readonly) readOnlyOpts.readOnly = 'readonly';
    return (
      <div className="other text sub">
        <h3>Other</h3>
        <div className="answer">
          <input name={props.id}
                 value={props.value}
                 type="text"
                 disabled={props.disabled}
                 {...readOnlyOpts} />
        </div>
      </div>
    );
  }
  return null;
};

class QuestionFieldMultipleChoiceInner extends React.Component {
  constructor(props) {
    super(props);

    let defaultOptions = [];
    if (_.has(props.config, 'optionsContextKey')) {
      let contextOptions = props.context[props.config.optionsContextKey];
      defaultOptions = this._getDefaultOptionValuesForOptionList(contextOptions);
    }
    if (_.has(props.config, 'options')) {
      defaultOptions = this._getDefaultOptionValuesForOptionList(props.config.options);
    }
    this.optionValues = defaultOptions;
    if (props.value.length) {
      _.each(props.value, o => {
        const match = _.find(this.optionValues, {description: o.description});
        if (match) {
          const i = _.indexOf(this.optionValues, match);
          this.optionValues.splice(i, 1, o);
        } else {
          this.optionValues.push(o);
        }
      });
    }
    this.orderOptions = _.get(props.config, 'orderOptions', false);
  }

  _getDefaultOptionValuesForOptionList(optionList) {
    return _.map(optionList, option => {
      return {checked: false, description: option};
    });
  }

  _getAnswerClassNames() {
    let classNames = 'answer';
    if (_.get(this.props.config, 'short', false)) {
      classNames += ' short';
    }
    return classNames;
  }

  handler(i, e) {
    if (!this.props.readonly) {
      let newOptionValues = this.optionValues;
      newOptionValues[i].checked = e.target.checked;
      newOptionValues = _.reject(newOptionValues, option => !option.checked);
      this.props.validate(newOptionValues);
      this.props.onChange(this, newOptionValues);
    }
  }

  render() {
    if (this.orderOptions) {
      this.optionValues = _.sortBy(this.optionValues, 'description');
    }
    let choices = _.map(this.optionValues, (option, i) => {
      let label = String.fromCharCode(97 + i).toUpperCase();
      return <QuestionFieldMultipleChoiceOption key={i}
                                                id={this.props.id + i}
                                                checked={option.checked}
                                                label={label}
                                                handler={this.handler.bind(this, i)}
                                                disabled={!this.props.visibleProps.enabled}
                                                readonly={this.props.readonly}>
                {option.description}
              </QuestionFieldMultipleChoiceOption>;
    });
    let currentValue = _.filter(this.props.currentValue, option => option.checked);
    currentValue = _.map(currentValue, option => option.description);
    if (this.orderOptions) currentValue = _.sortBy(currentValue);
    return (<div className={'multiple question ' + this.props.getClassValues()}>
      <div className="main">
        <div>
          <helpers.QuestionInstructions instructionText={this.props.instructions}
                                        id={this.props.id} />
          <helpers.QuestionHeader label={this.props.label}>
            {this.props.children.toString()}
          </helpers.QuestionHeader>
          <helpers.QuestionErrors errors={this.props.validationErrors} />
        </div>
        <div>
          <helpers.CurrentEntry currentValue={currentValue} />
          <div className="answer-wrapper">
            <div className={this._getAnswerClassNames()}>
              <ul>
                {choices}
              </ul>
            </div>
            <QuestionFieldMultipleChoiceOther includeOther={this.props.config.includeOther}
                                              id={this.props.id + '_other'}
                                              disabled={!this.props.visibleProps.enabled}
                                              readonly={this.props.readonly} />
          </div>
        </div>
      </div>
      <helpers.QuestionComments id={this.props.id}
                                placeholder={this.props.placeholder}
                                commentValue={this.props.commentValue}
                                onCommentChange={this.props.onCommentChange}
                                disabled={!this.props.visibleProps.enabled}
                                readonly={this.props.readonly} />
    </div>);
  }
}
let QuestionFieldMultipleChoice = baseQuestionField(QuestionFieldMultipleChoiceInner);

export {
  QuestionFieldText,
  QuestionFieldYesNo,
  QuestionFieldLikert,
  QuestionFieldSource,
  QuestionFieldMultipleChoice
};
