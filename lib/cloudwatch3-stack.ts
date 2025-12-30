import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as logs from 'aws-cdk-lib/aws-logs';

export interface CloudWatch3StackProps extends cdk.StackProps {
  readonly ec2InstanceIds: string[]; //Array of EC2 instance IDs 
}                                    //Hey stack, here are the EC2 instances you should monitor.”

/**
 * L3 construct for regional monitoring
 */
export class RegionalMonitoring extends Construct {
  constructor(scope: Construct, id: string, ec2InstanceIds: string[]) {
    super(scope, id);

    const region = cdk.Stack.of(this).region; //Get AWS Region dynamically

    // Log group
    new logs.LogGroup(this, 'AppLogs', { //Creates a CloudWatch Log Group
      logGroupName: `/aws/application/app-${region}`,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // EC2 CPU alarms for each instance
    ec2InstanceIds.forEach((instanceId, idx) => { //Loops through each EC2 instance ID & idx:unique alarm IDs
      const ec2CpuMetric = new cloudwatch.Metric({ //Defines a CloudWatch metric
        namespace: 'AWS/EC2', // AWS/EC2' namespace itself is system-defined
        metricName: 'CPUUtilization',
        dimensionsMap: { InstanceId: instanceId }, //Track CPU for THIS EC2 instance only
        statistic: 'Average',         //Average CPU every 5 minutes
        period: cdk.Duration.minutes(5), 
      });

      new cloudwatch.Alarm(this, `EC2HighCPU-${idx}`, {  
        alarmName: `EC2-HighCPU-${instanceId}-${region}`,
        metric: ec2CpuMetric,
        threshold: 80,
        evaluationPeriods: 2,
        alarmDescription: `EC2 CPU usage > 80% for ${instanceId}`,
      });
    });

    // Lambda errors
    const lambdaErrors = new cloudwatch.Metric({ // Counts total errors
      namespace: 'AWS/Lambda', //namespace - defines which AWS service the metric belongs to.
      metricName: 'Errors',  //'AWS/Lambda' is a system-defined namespace used by AWS for Lambda metrics.
      statistic: 'Sum',//statistic tells CloudWatch how to aggregate the data|Add up all error occurrences during the selected time period.|If the Lambda fails 3 times in 5 minutes → Sum = 3.
      period: cdk.Duration.minutes(5),//For every 5 minutes, CloudWatch calculates the total number of errors.
    });

    //Create an Alarm
    new cloudwatch.Alarm(this, 'LambdaErrorsAlarm', {
      alarmName: `Lambda-Errors-${region}`,//Sets the actual name of the alarm in AWS
      metric: lambdaErrors, // Tells the alarm which metric to watch
      threshold: 1, //The alarm triggers when: metric value ≥ 1|If even 1 Lambda error occurs → alarm fires
      evaluationPeriods: 1,//If 1 error happens in 5 minutes, alarm triggers immediately
      alarmDescription: 'Lambda errors detected', //Human-readable description
    });

    // RDS CPU alarms
    const rdsCpu = new cloudwatch.Metric({ //"rdsCpu" will store a CloudWatch Metric object|Creates a CloudWatch metric definition
      namespace: 'AWS/RDS',
      metricName: 'CPUUtilization',//Specifies which metric to track
      statistic: 'Average',//How CloudWatch should aggregate the data
      period: cdk.Duration.minutes(5),//Every 5 minutes, calculate the average CPU usage of RDS.
    });

    new cloudwatch.Alarm(this, 'RDSHighCPU', { 
      alarmName: `RDS-HighCPU-${region}`,
      metric: rdsCpu,
      threshold: 75,
      evaluationPeriods: 2,
      alarmDescription: 'RDS CPU usage > 75%',
    });

    // Dashboard
    new cloudwatch.Dashboard(this, 'MainDashboard', { //Creates a CloudWatch Dashboard
      dashboardName: `infra-dashboard-${region}`,
      widgets: [
        [
          new cloudwatch.GraphWidget({
            title: 'EC2 CPU Utilization',
            left: ec2InstanceIds.map(
              id =>
                new cloudwatch.Metric({
                  namespace: 'AWS/EC2',
                  metricName: 'CPUUtilization',
                  dimensionsMap: { InstanceId: id },
                  statistic: 'Average',
                  period: cdk.Duration.minutes(5),
                })
            ),
            width: 24,
          }),
        ],
        [
          new cloudwatch.GraphWidget({
            title: 'Lambda Errors',
            left: [lambdaErrors],
            width: 12,
          }),
          new cloudwatch.GraphWidget({
            title: 'RDS CPU Utilization',
            left: [rdsCpu],
            width: 12,
          }),
        ],
      ],
    });
  }
}

/**
 * Stack
 */
export class CloudWatch3Stack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CloudWatch3StackProps) {
    super(scope, id, props);

    new RegionalMonitoring(this, 'RegionalMonitoring', props.ec2InstanceIds);
  }
}
